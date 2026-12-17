'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { safeName, AppError, atomicWrite, realWithin } = require('./common.cjs');
const { actor } = require('./logger.cjs');
const { QUALITY } = require('./media.cjs');
// 「最好的一档」：请求 highest 时，已有这三档就算满足
const TOP_TIERS = ['super', 'high', 'flac'];
const qualitySatisfies = (have, requested) =>
  requested === 'highest'
    ? TOP_TIERS.includes(String(have || ''))
    : QUALITY.includes(String(have || '')) && QUALITY.indexOf(have) <= QUALITY.indexOf(requested);
function realFile(file) {
  try {
    const real = fs.realpathSync(file);
    return fs.statSync(real).isFile() ? real : '';
  } catch {
    return '';
  }
}
function registerLibraryFile(user, entry) {
  const real = realFile(entry.file);
  const existing = user.library.find((item) => item.file === entry.file) ||
    (real && user.library.find((item) => realFile(item.file) === real));
  if (!existing) {
    user.library.push(entry);
    return entry;
  }
  // A scan-imported row may point at the exact file just verified by the
  // downloader. Keep its stable ID for existing player tabs and enrich it
  // with the stronger download metadata instead of adding a second row.
  if (existing.platform === 'local' && (!existing.hash || existing.hash === entry.hash)) {
    for (const [key, value] of Object.entries(entry)) {
      if (!['id', 'file', 'added'].includes(key) && value !== undefined) existing[key] = value;
    }
  } else {
    for (const [key, value] of Object.entries(entry)) {
      if (['id', 'file', 'added'].includes(key)) continue;
      if ((existing[key] === undefined || existing[key] === null || existing[key] === '') && value !== undefined && value !== null && value !== '')
        existing[key] = value;
    }
  }
  return existing;
}
class Queue {
  constructor(store, media, directories, logger) {
    this.logger = logger;
    this.store = store;
    this.media = media;
    this.directories = directories;
    this.active = new Map();
    this.stopping = false;
    // 队列排空时通知外部（用于下载完成后自动清理重复文件）
    this.drained = new Set();
    for (const u of store.users.values()) {
      for (const j of u.queue)
        if (j.state === 'running') {
          const saved = u.library.find((x) => x.id === j.fileId && x.verified && fs.existsSync(x.file));
          j.state = saved ? 'done' : 'waiting';
          j.bytes = saved ? saved.bytes : 0;
          if (saved) {
            j.total = saved.bytes;
            j.note = '音频已保存；重启前的附加信息整理可能未完成';
          }
        }
      this.store.save(u);
    }
    this.timer = setInterval(() => this.pump(), 1500);
    this.timer.unref();
  }
  enqueue(user, tracks, { name = '歌曲下载', quality = user.settings.quality } = {}) {
    if (!['highest', ...QUALITY].includes(quality)) throw new AppError('无效音质');
    const jobs = [];
    if (user.queue.filter((j) => ['waiting', 'running', 'paused'].includes(j.state)).length + tracks.length > 10000)
      throw new AppError('待下载歌曲超过 10000 首，请先完成当前任务');
    // 音质优先级：下标越小越好。'highest' 表示“不限音质，取能拿到的最高”，
    // 它不是一个可比较的档位——已有 super/high/flac 就算满足，避免每次「下载全部」
    // 都把几百首已下过的歌重新下一次。
    const rank = (q) => {
      const i = QUALITY.indexOf(String(q || ''));
      return i < 0 ? 0 : i;
    };
    const satisfiedBy = (have) => (quality === 'highest' ? TOP_TIERS.includes(String(have || '')) : rank(have) <= rank(quality));
    for (const t of tracks) {
      if (!/^[a-fA-F0-9]{32}$/.test(t.hash)) continue;
      const directory = user.settings.directory;
      // 已有排队中的同曲任务，且它的音质不低于本次请求 → 跳过
      const old = user.queue.find(
        (j) =>
          j.hash === t.hash &&
          j.platform === t.platform &&
          j.directory === directory &&
          // 请求 highest 时任何排队中的任务都算覆盖（它最终也会取最高）；否则按音质档位比
          (quality === 'highest' || String(j.quality) === 'highest' || satisfiedBy(j.quality)) &&
          ['waiting', 'running', 'paused'].includes(j.state)
      );
      if (old) continue;
      // 曲库里已有同曲且文件还在：现存量质满足本次请求就跳过，只有明确请求更高音质时才补下
      const saved = user.library.find(
        (x) => x.hash === t.hash && (x.platform === t.platform || x.platform === 'local') && x.directory === directory && !x.copy && fs.existsSync(x.file)
      );
      // 老记录可能没有 quality 字段：不视为满足，宁可重下一次（落盘会比对复用）
      if (saved && QUALITY.includes(saved.quality) && satisfiedBy(saved.quality)) continue;
      const job = {
        id: crypto.randomUUID(),
        trackId: t.id,
        hash: t.hash,
        platform: t.platform,
        name: t.filename || t.title,
        group: name,
        playlistName: t.playlistName || '单曲下载',
        directory,
        quality,
        filenameFormat: user.settings.downloadFilename || 'artist-title',
        // 音质尾巴已下线，恒为 false
        includeQualitySuffix: false,
        artistFolder: user.settings.downloadArtistFolder !== false,
        options: { lyrics: user.settings.lyrics, cover: user.settings.cover, tags: user.settings.tags, mp3: user.settings.mp3 },
        state: 'waiting',
        bytes: 0,
        total: 0,
        created: Date.now(),
      };
      user.queue.push(job);
      jobs.push(job);
    }
    this.store.save(user);
    this.pump();
    return { added: jobs.length, skipped: tracks.length - jobs.length };
  }
  /**
   * 清理指定目录下由本应用创建且已过期的临时分片
   *
   * 用于「替换存储位置」场景：旧目录中的 `.part` 文件不会再有任务续写，
   * 若不主动清理将永久残留。仅删除符合本应用命名规则（`.kugou-<uuid>.part`）
   * 且超过 24 小时的文件，与下载前的清理规则保持一致。
   *
   * @param {object} user - 当前用户
   * @param {string} directory - 旧存储目录
   * @param {string[]} [playlistNames] - 旧目录下未完成任务所属的歌单目录名
   * @returns {Promise<number>} 删除的文件数（失败时静默返回 0）
   */
  async cleanupParts(user, directory, playlistNames = []) {
    if (!directory) return 0;
    let removed = 0;
    const clean = (folder) => {
      let names;
      try {
        names = fs.readdirSync(folder);
      } catch {
        return;
      }
      for (const name of names) {
        if (!/^\.kugou-[a-f0-9-]{36}\.part$/.test(name)) continue;
        const temp = path.join(folder, name);
        try {
          if (Date.now() - fs.lstatSync(temp).mtimeMs > 86400e3) {
            fs.rmSync(temp, { force: true });
            removed++;
          }
        } catch {}
      }
    };
    try {
      const root = await this.directories.authorize(user, directory, true);
      for (const name of new Set(playlistNames)) {
        if (typeof name !== 'string' || !name) continue;
        clean(path.join(root, safeName(name)));
      }
    } catch {}
    if (removed) this.logger?.info('download.parts.cleaned', { actor: actor(user.uid), removed });
    return removed;
  }
  action(user, id, action) {
    const jobs = id === 'all' ? user.queue : user.queue.filter((j) => j.id === id);
    if (!jobs.length) throw new AppError('下载任务不存在', 404);
    for (const j of jobs) {
      const active = this.active.get(j.id);
      if (action === 'pause' && ['running', 'waiting'].includes(j.state)) {
        j.state = 'paused';
        active?.controller.abort();
      } else if (action === 'resume' && j.state === 'paused') j.state = 'waiting';
      else if (action === 'retry' && ['failed', 'cancelled'].includes(j.state)) {
        j.state = 'waiting';
        j.error = '';
        j.bytes = 0;
      } else if (action === 'cancel' && ['waiting', 'running', 'paused'].includes(j.state)) {
        j.state = 'cancelled';
        active?.controller.abort();
      }
    }
    this.store.save(user);
    this.pump();
  }
  async clear(user, { scope = 'finished', ids } = {}) {
    if (!['finished', 'all'].includes(scope)) throw new AppError('清除范围无效');
    if (ids !== undefined && (!Array.isArray(ids) || !ids.length || ids.length > 10000 || ids.some((id) => typeof id !== 'string')))
      throw new AppError('请选择要清除的任务');
    const selected = ids && new Set(ids);
    const jobs = user.queue.filter((j) => (!selected || selected.has(j.id)) &&
      (scope === 'all' || (['done', 'failed', 'cancelled'].includes(j.state) && !this.active.has(j.id))));
    const removed = new Set(jobs.map((j) => j.id));
    const pending = [];
    for (const j of jobs) {
      const active = this.active.get(j.id);
      if (['waiting', 'running', 'paused'].includes(j.state)) j.state = 'cancelled';
      if (active) {
        active.controller.abort();
        pending.push(active.promise);
      }
    }
    // Let aborted workers finish saving their state before removing records.
    // Existing verified audio and library entries are never deleted here.
    await Promise.all(pending);
    user.queue = user.queue.filter((j) => !removed.has(j.id));
    this.store.save(user);
    return { cleared: removed.size };
  }
  pump() {
    if (this.stopping) return;
    let count = this.active.size;
    if (count >= 4) return;
    for (const u of this.store.users.values()) {
      const own = [...this.active.values()].filter((x) => x.uid === u.uid).length;
      let available = Math.min(4 - count, Math.max(0, u.settings.concurrency - own));
      for (const j of u.queue) {
        if (!available || count >= 4) break;
        if (j.state !== 'waiting' || this.active.has(j.id)) continue;
        available--;
        count++;
        const controller = new AbortController();
        const active = { uid: u.uid, controller };
        this.active.set(j.id, active);
        active.promise = this.run(u, j, controller.signal).finally(() => {
          this.active.delete(j.id);
          this.pump();
        });
      }
    }
    this.checkDrained();
  }
  /** 所有任务都结束时，每个用户只通知一次 onDrained（重新入队会重置）。 */
  checkDrained() {
    if (typeof this.onDrained !== 'function') return;
    for (const u of this.store.users.values()) {
      const pending = u.queue.some((j) => ['waiting', 'running', 'paused'].includes(j.state));
      const active = [...this.active.values()].some((x) => x.uid === u.uid);
      if (pending || active) {
        this.drained.delete(u.uid);
        continue;
      }
      if (this.drained.has(u.uid)) continue;
      this.drained.add(u.uid);
      try {
        Promise.resolve(this.onDrained(u)).catch(() => {});
      } catch {}
    }
  }
  async run(user, job, signal) {
    let part;
    job.state = 'running';
    job.started = Date.now();
    job.error = '';
    const log = { actor: actor(user.uid), jobId: job.id, platform: job.platform, quality: job.quality };
    this.logger?.info('download.started', log);
    this.store.save(user);
    try {
      const root = await this.directories.authorize(user, job.directory, true),
        // 开启「按歌手目录分类」时歌手目录是唯一层级，不再建歌单/单曲目录
        subDir = job.artistFolder ? '' : safeName(job.playlistName),
        folder = subDir ? path.join(root, subDir) : root;
      if (!fs.existsSync(folder)) fs.mkdirSync(folder, { mode: 0o700 });
      realWithin(root, folder);
      await this.directories.authorize(user, folder, true);
      // Remove only expired temporary files created by this application.
      for (const name of fs.readdirSync(folder)) {
        if (!/^\.kugou-[a-f0-9-]{36}\.part$/.test(name)) continue;
        const temp = path.join(folder, name);
        if (Date.now() - fs.lstatSync(temp).mtimeMs > 86400e3) fs.rmSync(temp, { force: true });
      }
      const track = this.store.track(user, job.trackId);
      // 运行前再判一次：排队期间可能已经有别的任务把这首歌下好、或文件本来就在。
      // 命中就标完成、不再下载——否则重复任务会白跑一遍流量（曾一天白下 1000+ 次）。
      const already = user.library.find(
        (x) =>
          x.hash === job.hash &&
          (x.platform === job.platform || x.platform === 'local') &&
          x.directory === job.directory &&
          !x.copy &&
          x.file &&
          fs.existsSync(x.file) &&
          qualitySatisfies(x.quality, job.quality)
      );
      if (already) {
        const bytes = fs.statSync(already.file).size;
        job.state = 'done';
        job.fileId = already.id;
        job.bytes = job.total = bytes;
        job.finished = Date.now();
        job.note = '本地已存在，跳过下载';
        this.store.save(user);
        this.logger?.info('download.skipped.existing', { ...log, bytes });
        this.exportFolder(user, folder, job.artistFolder);
        return;
      }
      const result = await this.media.fetchAudio(user, job.platform, track, folder, {
        qualities: job.quality === 'highest' ? QUALITY : [job.quality],
        signal,
        onProgress: (bytes, total) => {
          job.bytes = bytes;
          job.total = total;
        },
      });
      part = result.part;
      const vipNotice = result.vipNotice || '';
      if (signal.aborted) throw new Error('任务已中止');
      await this.directories.authorize(user, folder, true);
      const title = String(track.title || track.filename || '未命名歌曲').trim();
      const artist = String(track.artist || '未知歌手').trim();
      const baseName = job.filenameFormat === 'title'
        ? title
        : job.filenameFormat === 'title-artist'
          ? `${title} - ${artist}`
          : `${artist} - ${title}`;
      const qualitySuffix = job.includeQualitySuffix ? ` [${result.quality}]` : '';
      const filenameBase = safeName(baseName).slice(0, Math.max(1, 110 - qualitySuffix.length)).trimEnd() + qualitySuffix;
      const filename = filenameBase + `.${result.format}`;
      // 按歌手分一级目录：梁静茹/梁静茹-勇气.mp3
      // 歌手名要用与文件名相同的清洗规则，避免 / \\ 之类字符把目录打断
      const artistDir = job.artistFolder ? safeName(artist) : '';
      const targetDir = artistDir ? path.join(folder, artistDir) : folder;
      let file = path.join(targetDir, filename);
      // 同名文件已存在时先比对内容（大小一致即同一首同一音质）：直接复用，
      // 不再另存副本——否则每次重复下载都会多占一份空间（曾累计出 824 个副本 / 25.8 GB）。
      // 只有内容确实不同（如同名不同版本）才另存并加可识别后缀，绝不覆盖用户已有文件。
      let reuse = false;
      if (fs.existsSync(file)) {
        const existingBytes = fs.statSync(file).size;
        const partBytes = fs.statSync(part).size;
        // 容差要盖住旧文件里已写入的封面/标签（几十 KB），否则同一首歌会被判成“不同”而另存副本
        reuse = Math.abs(existingBytes - partBytes) <= Math.max(2 * 1024 * 1024, existingBytes * 0.05);
        if (!reuse) file = path.join(targetDir, filename.replace(/\.[^.]+$/, `-dup-${job.id.slice(0, 8)}.${result.format}`));
      }
      // Filename preferences must not make a previously scanned download look new.
      // Older versions wrote an artist-title name with a hash/quality suffix; reuse
      // that exact legacy path when the scan row and downloaded audio still match.
      if (!reuse) {
        const legacyBase = safeName(`${artist} - ${title}`).slice(0, 110);
        const legacyName = `${legacyBase} [${job.hash.slice(0, 8)}-${result.quality}].${result.format}`;
        const legacy = user.library.find((item) =>
          item.platform === 'local' &&
          !item.copy &&
          item.file &&
          path.dirname(path.resolve(item.file)) === path.resolve(folder) &&
          path.basename(item.file) === legacyName &&
          String(item.title || '') === title &&
          String(item.artist || '') === artist &&
          String(item.quality || '') === String(result.quality) &&
          String(item.format || path.extname(item.file).slice(1)).toLowerCase() === String(result.format).toLowerCase()
        );
        if (legacy) {
          try {
            const legacyStat = fs.lstatSync(legacy.file);
            if (legacyStat.isFile() && !legacyStat.isSymbolicLink()) {
              const partBytes = fs.statSync(part).size;
              if (Math.abs(legacyStat.size - partBytes) <= Math.max(2 * 1024 * 1024, legacyStat.size * 0.05)) {
                file = legacy.file;
                reuse = true;
              }
            }
          } catch {
            // A stale or concurrently removed scan row is not a reusable file.
          }
        }
      }
      if (!reuse) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        try {
          fs.linkSync(part, file);
        } catch (e) {
          if (!['ENOTSUP', 'EOPNOTSUPP', 'EPERM', 'EXDEV'].includes(e.code)) throw e;
          fs.copyFileSync(part, file, fs.constants.COPYFILE_EXCL);
          const fd = fs.openSync(file, 'r+');
          try {
            fs.fsyncSync(fd);
          } finally {
            fs.closeSync(fd);
          }
        }
      }
      fs.unlinkSync(part);
      part = null;
      const entry = {
        ...track,
        id: crypto.randomUUID(),
        trackId: track.id,
        file,
        directory: root,
        bytes: result.bytes,
        format: result.format,
        quality: result.quality,
        requestedQuality: job.quality,
        duration: result.duration,
        added: Date.now(),
        verified: true,
      };
      // Record a verified audio file before optional metadata work so an interruption cannot orphan it.
      const savedEntry = registerLibraryFile(user, entry);
      job.fileId = savedEntry.id;
      this.store.save(user);
      try {
        const extras = await this.media.metadata(user, job.platform, track, file, job.options, signal);
        job.note = [vipNotice, ...extras.warnings].filter(Boolean).join('；');
        if (job.note) this.logger?.warn('download.metadata.warning', { ...log, message: job.note });
        if (extras.mp3File)
          registerLibraryFile(user, {
            ...entry,
            id: crypto.randomUUID(),
            file: extras.mp3File,
            bytes: fs.statSync(extras.mp3File).size,
            format: 'mp3',
            quality: '320',
            copy: true,
          });
      } catch (e) {
        job.note = [vipNotice, '音频已保存，附加文件未全部完成'].filter(Boolean).join('；');
        this.logger?.warn('download.metadata.failed', { ...log, error: e });
      }
      savedEntry.bytes = fs.statSync(file).size;
      job.state = 'done';
      job.bytes = job.total = savedEntry.bytes;
      job.finished = Date.now();
      this.exportFolder(user, folder);
      this.logger?.info('download.completed', { ...log, bytes: savedEntry.bytes, format: result.format,
        actualQuality: result.quality, durationMs: Date.now() - job.started });
    } catch (e) {
      if (signal.aborted || this.stopping) this.logger?.info('download.interrupted', { ...log, state: job.state });
      else this.logger?.error('download.failed', { ...log, durationMs: Date.now() - job.started, error: e });
      if (part) fs.rmSync(part, { force: true });
      if (job.state === 'running') {
        job.state = this.stopping ? 'waiting' : 'failed';
        job.error = this.stopping ? '' : String(e.message || '下载失败').slice(0, 500);
      }
    } finally {
      this.store.save(user);
    }
  }
  exportFolder(user, folder, skip) {
    if (skip) return;
    // 开启「按歌手分目录」后歌曲在 folder 的一级子目录里，导出的播放列表要一起带上
    const entries = user.library.filter((x) => {
      const rel = path.relative(folder, path.dirname(x.file));
      return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel) && !rel.includes(path.sep));
    });
    const relOf = (file) => path.relative(folder, file).split(path.sep).join('/');
    atomicWrite(
      path.join(folder, '歌单.m3u8'),
      '#EXTM3U\n' + entries.map((x) => `#EXTINF:${Math.round(x.duration)},${x.artist} - ${x.title}\n${relOf(x.file)}`).join('\n')
    );
    atomicWrite(
      path.join(folder, '歌曲清单.json'),
      JSON.stringify(
        entries.map(({ file, ...x }) => ({ ...x, filename: path.basename(file) })),
        null,
        2
      )
    );
  }
  async close() {
    this.stopping = true;
    clearInterval(this.timer);
    for (const a of this.active.values()) a.controller.abort();
    while (this.active.size) await new Promise((r) => setTimeout(r, 50));
  }
  public(user) {
    return user.queue.map(({ directory, options, filenameFormat, includeQualitySuffix, artistFolder, ...j }) => j);
  }
}
module.exports = { Queue };
