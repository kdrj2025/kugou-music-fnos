'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { AppError, safeName, realWithin, within } = require('./common.cjs');
const QUALITY = ['super', 'high', 'flac', '320', '128'];
const QUALITY_NAMES = { super: 'DSD', high: 'Hi-Res', flac: '无损 FLAC', 320: '320K', 128: '128K' };
function detect(buffer) {
  if (buffer.subarray(0, 4).toString() === 'fLaC') return 'flac';
  if (buffer.subarray(0, 4).toString() === 'OggS') return 'ogg';
  if (buffer.subarray(0, 3).toString() === 'ID3' || (buffer[0] === 255 && (buffer[1] & 224) === 224)) return 'mp3';
  if (buffer.subarray(0, 4).toString() === 'DSD ') return 'dsf';
  if (buffer.subarray(0, 4).toString() === 'FRM8') return 'dff';
  if (buffer.subarray(0, 4).toString() === 'RIFF') return 'wav';
  if (buffer.subarray(4, 8).toString() === 'ftyp') return 'm4a';
  return '';
}
function ffmpeg(args, signal) {
  return new Promise((resolve, reject) => {
    const cmd = process.env.FFMPEG_PATH || path.join(__dirname, 'bin', `ffmpeg-linux-${process.arch}`);
    const child = spawn(cmd, ['-nostdin', '-hide_banner', ...args], { stdio: ['ignore', 'pipe', 'pipe'], signal });
    let error = '',
      output = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), 15 * 60e3);
    child.stderr.on('data', (x) => {
      error = (error + x).slice(-3000);
    });
    child.stdout.on('data', (x) => {
      output = (output + x).slice(-3000);
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      code === 0 ? resolve({ output, error }) : reject(new Error(signal?.aborted ? '任务已中止' : '音频处理失败：' + error.slice(-300)));
    });
  });
}
async function safeFetch(url, options = {}) {
  for (let i = 0; i < 5; i++) {
    const parsed = new URL(url);
    if (
      !['https:', 'http:'].includes(parsed.protocol) ||
      parsed.username ||
      parsed.password ||
      !/(^|\.)(kugou\.com|kgimg\.com|kugou\.net|kugoumusic\.com)$/.test(parsed.hostname)
    )
      throw new AppError('音频来源域名不受信任', 502);
    const response = await fetch(parsed, { ...options, redirect: 'manual' });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel();
      url = new URL(response.headers.get('location'), parsed).href;
      continue;
    }
    return response;
  }
  throw new AppError('音频地址重定向次数过多', 502);
}
class Media {
  constructor(store, api, directories, catalog, auth) {
    this.store = store;
    this.api = api;
    this.directories = directories;
    this.catalog = catalog;
    this.auth = auth;
  }
  async qualityPlan(user, platform, track, qualities, action = '下载') {
    const requested = qualities.filter((quality) => QUALITY.includes(quality));
    if (!this.catalog?.trackPrivileges || !track?.id) return { qualities: requested, blocked: [], notice: '' };
    let privilege;
    try {
      privilege = (await this.catalog.trackPrivileges(user, platform, [track.id])).privileges?.[0];
    } catch {
      throw new AppError(`无法确认歌曲会员权益，暂时不能${action}；请稍后重试。`, 503, 'PRIVILEGE_UNAVAILABLE');
    }
    const vipQualities = new Set(privilege?.vip_qualities || []);
    const freeQualities = new Set(privilege?.free_qualities || []);
    if (!privilege || (!vipQualities.size && !freeQualities.size))
      throw new AppError(`无法确认歌曲会员权益，暂时不能${action}；请稍后重试。`, 503, 'PRIVILEGE_UNAVAILABLE');
    if (!vipQualities.size) return { qualities: requested, blocked: [], notice: '' };
    // VIP 歌曲不允许非会员通过自动降到低音质绕过歌曲级会员限制。
    const account = this.store.publicAccount(user, platform);
    let membership = account.loggedIn ? null : { available: true, active: false, loggedIn: false };
    if (account.loggedIn && this.auth?.membership) {
      try { membership = await this.auth.membership(user, platform); } catch { membership = null; }
    }
    const membershipKnown = membership?.available === true && typeof membership.active === 'boolean' && !membership.stale;
    if (!membershipKnown)
      throw new AppError(`歌曲会员状态无法确认，暂时不能${action}；请刷新会员状态或重新登录后重试。`, 503, 'MEMBERSHIP_UNAVAILABLE');
    if (!membership.active) {
      const labels = [...vipQualities].map((quality) => QUALITY_NAMES[quality] || quality).join('、');
      const accountStatus = account.loggedIn ? '当前账号未检测到对应会员' : '请先登录对应版本账号确认会员状态';
      const notice = `${accountStatus}；该歌曲含会员专享音质（${labels}），无法${action}。`;
      return { qualities: [], blocked: [...vipQualities], notice };
    }
    const requirements = new Map((privilege.quality_requirements || []).map((item) => [item.quality, item.require_vip_type]));
    const hasConceptSvip = Array.isArray(membership.products) && membership.products.some((item) => item.active && item.code === 'svip');
    const blocked = requested.filter((quality) => vipQualities.has(quality)).filter((quality) => {
      const requirement = requirements.get(quality) || 'concept';
      if (requirement === 'suvip') {
        if (platform === 'standard') return false; // 标准版权益类型不足以可靠判断超级音质资格
        return !hasConceptSvip;
      }
      return false;
    });
    if (!blocked.length) return { qualities: requested, blocked: [], notice: '' };

    const allowed = requested.filter((quality) => !blocked.includes(quality));
    const needsSvip = blocked.some((quality) => requirements.get(quality) === 'suvip');
    const neededMember = needsSvip ? '酷狗概念版超级 VIP' : platform === 'lite' ? '酷狗概念版 VIP' : '酷狗音乐 VIP';
    const labels = blocked.map((quality) => QUALITY_NAMES[quality] || quality).join('、');
    let accountStatus = account.loggedIn ? '当前账号未检测到所需会员' : '当前账号尚未登录';
    if (needsSvip && membership.active) accountStatus = '当前会员不包含超级 VIP 音质权益';
    const message = allowed.length
      ? `${accountStatus}；${labels}需要${neededMember}，本次将跳过受限音质并使用可用音质${action}。`
      : `${accountStatus}；所选${labels}需要${neededMember}，无法${action}。`;
    return { qualities: allowed, blocked, notice: message };
  }
  async preflightDownloads(user, platform, tracks, quality = 'highest') {
    if (!['highest', ...QUALITY].includes(quality)) throw new AppError('无效音质');
    if (!this.catalog?.trackPrivileges) throw new AppError('无法检查歌曲会员权益，暂未加入下载列表；请稍后重试。', 503, 'PRIVILEGE_UNAVAILABLE');
    const candidates = tracks.filter((track) => /^[a-f0-9]{32}$/i.test(track?.hash || ''));
    const identity = (track) => typeof track?.id === 'string' && track.id ? `id:${track.id}` : `hash:${track?.hash || ''}`;
    const ids = [...new Set(candidates.map((track) => track.id).filter((id) => typeof id === 'string' && id))];
    const privileges = new Map();
    try {
      for (let offset = 0; offset < ids.length; offset += 50) {
        const batch = await this.catalog.trackPrivileges(user, platform, ids.slice(offset, offset + 50));
        for (const privilege of batch.privileges || []) privileges.set(privilege.id, privilege);
      }
    } catch {
      throw new AppError('无法检查歌曲会员权益，暂未加入下载列表；请稍后重试。', 503, 'PRIVILEGE_UNAVAILABLE');
    }

    const excluded = new Set(),
      unverified = new Set(),
      vipTracks = new Map();
    for (const track of candidates) {
      if (typeof track.id !== 'string' || !track.id) {
        excluded.add(identity(track));
        unverified.add(identity(track));
        continue;
      }
      const privilege = privileges.get(track.id),
        vipQualities = new Set(privilege?.vip_qualities || []),
        freeQualities = new Set(privilege?.free_qualities || []);
      if (!privilege || (!vipQualities.size && !freeQualities.size)) {
        excluded.add(identity(track));
        unverified.add(identity(track));
      } else if (vipQualities.size) vipTracks.set(track.id, { track, privilege, vipQualities });
    }

    let skippedVip = 0,
      membershipUnknown = false,
      superVipSkipped = 0;
    if (vipTracks.size) {
      const account = this.store.publicAccount(user, platform);
      let membership = account.loggedIn ? null : { available: true, active: false };
      if (account.loggedIn && this.auth?.membership) {
        try { membership = await this.auth.membership(user, platform); } catch { membership = null; }
      }
      const known = membership?.available === true && typeof membership.active === 'boolean' && !membership.stale;
      const requested = quality === 'highest' ? QUALITY : [quality];
      const hasConceptSvip = Array.isArray(membership?.products) && membership.products.some((item) => item.active && item.code === 'svip');
      for (const [id, item] of vipTracks) {
        if (!known || !membership.active) {
          excluded.add(`id:${id}`);
          skippedVip++;
          membershipUnknown ||= !known;
          continue;
        }
        const requirements = new Map((item.privilege.quality_requirements || []).map((entry) => [entry.quality, entry.require_vip_type]));
        const blocked = requested.filter((tier) => item.vipQualities.has(tier) && requirements.get(tier) === 'suvip' && platform !== 'standard' && !hasConceptSvip);
        if (blocked.length && !requested.some((tier) => !blocked.includes(tier))) {
          excluded.add(`id:${id}`);
          skippedVip++;
          superVipSkipped++;
        }
      }
    }

    const notices = [];
    if (membershipUnknown && skippedVip) notices.push(`会员状态无法确认，${skippedVip} 首 VIP 歌曲未加入下载列表`);
    else if (skippedVip) notices.push(`当前账号没有所需会员，${skippedVip} 首 VIP 歌曲未加入下载列表`);
    if (superVipSkipped) notices.push(`${superVipSkipped} 首歌曲所选音质需要概念版超级 VIP，未加入下载列表`);
    if (unverified.size) notices.push(`${unverified.size} 首歌曲的权益无法确认，未加入下载列表`);
    return {
      tracks: tracks.filter((track) => !excluded.has(identity(track))),
      skippedVip,
      skippedUnverified: unverified.size,
      notice: notices.join('；'),
    };
  }
  async resource(user, platform, track, quality) {
    const params = { hash: track.hash, album_id: track.album_id, album_audio_id: track.album_audio_id, quality };
    const account = this.api.device(user, platform);
    let body;
    if (account.cookie.auth) {
      try {
        const a = await this.api.call(user, platform, 'song_auth', params);
        if (a.data?.auth && a.data?.open_time) body = await this.api.call(user, platform, 'song_url_auth', { ...params, ...a.data });
      } catch {}
    }
    if (!body) body = await this.api.call(user, platform, 'song_url', params);
    const data = body.data || body;
    const urls = [data.url, data.backupUrl, data.backup_url, data.backupurl].flat().filter((x) => typeof x === 'string' && /^https?:\/\//.test(x));
    if (!urls.length) throw new AppError('当前账号没有此音质的完整音频资源', 403, 'AUDIO_UNAVAILABLE');
    if (data.is_free_part || data.free_part || Number(data.isFreePart) === 1)
      throw new AppError('仅提供试听片段，无法保存完整歌曲', 403, 'PREVIEW_ONLY');
    return { ...data, urls };
  }
  async fetchAudio(user, platform, track, directory, { qualities = QUALITY, signal, onProgress = () => {}, action = '下载', qualityPlan } = {}) {
    const plan = qualityPlan || await this.qualityPlan(user, platform, track, qualities, action);
    const candidates = plan.qualities;
    if (!candidates.length && plan.blocked.length) throw new AppError(plan.notice, 403, 'VIP_REQUIRED');
    const errors = [];
    for (const quality of candidates) {
      if (signal?.aborted) throw new Error('任务已中止');
      let resource;
      try {
        resource = await this.resource(user, platform, track, quality);
      } catch (e) {
        errors.push(`${quality}: ${e.message}`);
        continue;
      }
      for (const url of resource.urls) {
        let part;
        try {
          const res = await safeFetch(url, { signal: AbortSignal.any([signal || new AbortController().signal, AbortSignal.timeout(240000)]) });
          if (!res.ok) throw new Error(`音频下载 HTTP ${res.status}`);
          const total = Number(res.headers.get('content-length') || 0),
            space = fs.statfsSync(directory);
          if (Number(space.bavail) * Number(space.bsize) < Math.max(total, 256 * 1024 ** 2) + 512 * 1024 ** 2) {
            await res.body.cancel();
            throw new Error('目标磁盘剩余空间不足');
          }
          part = path.join(directory, '.kugou-' + crypto.randomUUID() + '.part');
          let header = Buffer.alloc(0),
            bytes = 0,
            last = 0;
          const meter = new Transform({
            transform(chunk, _, cb) {
              bytes += chunk.length;
              if (header.length < 64) header = Buffer.concat([header, chunk.subarray(0, 64 - header.length)]);
              if (Date.now() - last > 700) {
                onProgress(bytes, total);
                last = Date.now();
              }
              cb(null, chunk);
            },
          });
          await pipeline(Readable.fromWeb(res.body), meter, fs.createWriteStream(part, { flags: 'wx', mode: 0o600 }), { signal });
          const fd = fs.openSync(part, 'r+');
          try {
            fs.fsyncSync(fd);
          } finally {
            fs.closeSync(fd);
          }
          if (bytes < 32768 || (total && total !== bytes) || fs.statSync(part).size !== bytes) throw new Error('音频文件写入不完整');
          const format = detect(header);
          if (!format) throw new Error('文件为加密或未知音频格式，未保存');
          const { parseFile } = await import('music-metadata');
          const metadata = await parseFile(part);
          const duration = metadata.format.duration || 0;
          if (track.duration > 60 && duration < track.duration * 0.9) throw new Error('音频时长不足，疑似试听片段');
          if (quality === 'super' && !['dsf', 'dff'].includes(format)) throw new Error('上游没有返回 DSD 音频');
          if (['high', 'flac'].includes(quality) && !['flac', 'wav', 'm4a'].includes(format)) throw new Error('上游返回的音质低于所选音质');
          if (quality === 'high' && (metadata.format.bitsPerSample || 0) < 24) throw new Error('上游没有返回 Hi-Res 音频');
          await this.stripFooter(part, format);
          await ffmpeg(['-v', 'error', '-xerror', '-err_detect', 'explode', '-i', part, '-map', '0:a:0', '-f', 'null', '-'], signal);
          onProgress(bytes, total || bytes);
          return {
            part,
            quality,
            vipNotice: plan.notice,
            format,
            duration,
            bits: metadata.format.bitsPerSample || 0,
            sampleRate: metadata.format.sampleRate || 0,
            bytes: fs.statSync(part).size,
          };
        } catch (e) {
          if (part) fs.rmSync(part, { force: true });
          if (signal?.aborted) throw e;
          errors.push(`${quality}: ${e.message}`);
        }
      }
    }
    const detail = errors.slice(-5).join('；') || '没有可下载的完整音频';
    throw new AppError(plan.notice ? `${detail}；${plan.notice}` : detail, 403, plan.blocked.length ? 'VIP_REQUIRED' : 'AUDIO_UNAVAILABLE');
  }
  async stripFooter(file, format) {
    if (format !== 'flac') return;
    const fd = fs.openSync(file, 'r+');
    try {
      const size = fs.fstatSync(fd).size,
        n = Math.min(size, 4096),
        tail = Buffer.alloc(n);
      fs.readSync(fd, tail, 0, n, size - n);
      if (tail.subarray(-4).equals(Buffer.from([14, 85, 255, 240]))) {
        const i = tail.lastIndexOf(Buffer.from([240, 0, 255, 15]));
        if (i >= 0 && n - i < 1024) {
          fs.ftruncateSync(fd, size - n + i);
          fs.fsyncSync(fd);
        }
      }
    } finally {
      fs.closeSync(fd);
    }
  }
  async metadata(user, platform, track, file, options, signal) {
    const stem = file.replace(/\.[^.]+$/, '');
    let cover = '',
      mp3File = '';
    const warnings = [];
    if (options.cover && /^https?:/.test(track.cover)) {
      try {
        const r = await safeFetch(track.cover, { signal: AbortSignal.timeout(15000) });
        if (!r.ok) throw new Error('封面未返回');
        const chunks = [];
        let length = 0;
        for await (const chunk of r.body) {
          length += chunk.length;
          if (length > 5e6) throw new Error('封面过大');
          chunks.push(Buffer.from(chunk));
        }
        cover = stem + '.jpg';
        if (!fs.existsSync(cover)) require('./common.cjs').atomicWrite(cover, Buffer.concat(chunks));
      } catch {
        warnings.push('封面暂不可用');
      }
    }
    if (options.lyrics) {
      try {
        const b = await this.api.call(user, platform, 'search_lyric', {
          hash: track.hash,
          album_audio_id: track.album_audio_id,
          keywords: track.filename,
          duration: Math.round(track.duration * 1000),
        });
        const candidate = b.candidates?.[0] || b.data?.candidates?.[0];
        if (!candidate) throw new Error('没有歌词');
        const d = await this.api.call(user, platform, 'lyric', { id: candidate.id, accesskey: candidate.accesskey, fmt: 'lrc', decode: true });
        if (!d.decodeContent) throw new Error('没有歌词');
        if (!fs.existsSync(stem + '.lrc')) require('./common.cjs').atomicWrite(stem + '.lrc', d.decodeContent);
      } catch {
        warnings.push('歌词暂不可用');
      }
    }
    if (signal?.aborted) return { warnings, mp3File };
    if (options.tags) {
      const output = stem + '.' + crypto.randomUUID() + '.tagged' + path.extname(file);
      try {
        const args = ['-v', 'error', '-i', file];
        if (cover) args.push('-i', cover);
        args.push('-map', '0:a:0');
        if (cover) args.push('-map', '1:v:0', '-disposition:v', 'attached_pic');
        args.push(
          '-c',
          'copy',
          '-metadata',
          `title=${track.title}`,
          '-metadata',
          `artist=${track.artist}`,
          '-metadata',
          `album=${track.album || ''}`,
          output
        );
        await ffmpeg(args, signal);
        await ffmpeg(['-v', 'error', '-xerror', '-err_detect', 'explode', '-i', output, '-map', '0:a:0', '-f', 'null', '-'], signal);
        const fd = fs.openSync(output, 'r+');
        try {
          fs.fsyncSync(fd);
        } finally {
          fs.closeSync(fd);
        }
        fs.renameSync(output, file);
      } catch {
        fs.rmSync(output, { force: true });
        warnings.push('标签写入未完成');
      }
    }
    if (options.mp3 && path.extname(file) !== '.mp3' && !signal?.aborted) {
      const temp = stem + '.' + crypto.randomUUID() + '.tmp.mp3';
      try {
        mp3File = stem + '.mp3';
        if (fs.existsSync(mp3File)) throw new Error('MP3 副本已存在');
        await ffmpeg(
          [
            '-v',
            'error',
            '-i',
            file,
            '-map',
            '0:a:0',
            '-c:a',
            'libmp3lame',
            '-b:a',
            '320k',
            '-metadata',
            `title=${track.title}`,
            '-metadata',
            `artist=${track.artist}`,
            temp,
          ],
          signal
        );
        await ffmpeg(['-v', 'error', '-xerror', '-i', temp, '-map', '0:a:0', '-f', 'null', '-'], signal);
        fs.copyFileSync(temp, mp3File, fs.constants.COPYFILE_EXCL);
        const fd = fs.openSync(mp3File, 'r+');
        try {
          fs.fsyncSync(fd);
        } finally {
          fs.closeSync(fd);
        }
      } catch {
        mp3File = '';
        warnings.push('MP3 副本未生成或已存在');
      } finally {
        fs.rmSync(temp, { force: true });
      }
    }
    return { warnings, mp3File };
  }
}
module.exports = { Media, detect, ffmpeg, safeFetch, QUALITY };
