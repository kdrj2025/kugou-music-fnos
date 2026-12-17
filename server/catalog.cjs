'use strict';
const { normalizeTrack, trackDuration, AppError } = require('./common.cjs');

// 上游几个推荐/电台接口的返回层级并不统一（列表既可能在 data 本身，也可能在
// data.info / data.songs / data.list 里），这里集中做一次兼容，避免每个接口各写一套。
function pickList(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return [];
  for (const key of ['song_list', 'songlist', 'songs', 'info', 'list']) if (Array.isArray(value[key])) return value[key];
  return [];
}
function looksLikeSong(row) {
  return !!row && typeof row === 'object' && !!(row.hash || row.FileHash || row.filename || row.audio_info || row.album_audio_id || row.songid);
}
// 电台/场景分类的字段名在各版本里差异很大：先按已知候选键取，取不到再"按值猜键"。
// 后者是为了在上游改了字段名时不至于整块分类消失（猜错也只是取到错误编号，不会崩）。
const NAME_BLOCK = /img|icon|pic|url|uri|hash|desc|remark|color|bg|cover|link|jump|scheme/i;
// 热榜发现里的第一张卡片：新歌速递，点开按发行日期浏览
const newSongEntry = { id: 'newsongs', kind: 'newsongs', name: '新歌速递', cover: '', description: '每天更新的新发行歌曲', update: '每日更新' };
const ID_BLOCK = /size|count|num|type|time|status|code|ver|sort|rank|order/i;
const PRIVILEGE_TTL = 60 * 60e3;
const PRIVILEGE_CACHE_MAX = 5000;
const PRIVILEGE_BATCH_SIZE = 20;
function shortText(value) {
  return typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
}
function classId(row) {
  for (const key of ['fmid', 'fm_id', 'fmId', 'fmID', 'classid', 'class_id', 'classId', 'scene_id', 'sceneId', 'tag_id', 'tagid', 'id'])
    if (row?.[key] !== undefined && row[key] !== null && row[key] !== '') return row[key];
  for (const [key, value] of Object.entries(row || {})) {
    if (NAME_BLOCK.test(key) || ID_BLOCK.test(key)) continue;
    const text = shortText(value);
    if (!/^\d{1,10}$/.test(text)) continue;
    // 只在"看起来就是编号字段"时猜，避免把时长/音量之类的数字当编号
    if (/(^|[a-z])_?id$/i.test(key) || /^(fm|class|scene|tag)/i.test(key)) return text;
  }
  return undefined;
}
function className(row) {
  for (const key of ['fmname', 'name', 'fm_name', 'fmName', 'classname', 'class_name', 'className', 'title', 'scene_name', 'tag_name', 'label'])
    if (typeof row?.[key] === 'string' && row[key].trim()) return row[key];
  for (const [key, value] of Object.entries(row || {})) {
    if (NAME_BLOCK.test(key) || ID_BLOCK.test(key)) continue;
    const text = shortText(value);
    if (text && text.length <= 20 && !/^\d+$/.test(text) && !/^https?:/i.test(text)) return text;
  }
  return undefined;
}
function looksLikeClass(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return false;
  // 歌曲行不能当成分类：分类行没有 filename/audio_info，名字也不会是 "歌手 - 歌名.mp3"
  if (row.filename || row.audio_info) return false;
  const id = classId(row),
    name = className(row);
  if (id === undefined || id === null || name === undefined || name === null) return false;
  const text = String(name).trim();
  if (!text || text.length > 30) return false;
  if (/\.(mp3|flac|m4a|ape|wav|ogg|aac)$/i.test(text) || text.includes(' - ')) return false;
  // fmid/scene id 都是短数字或短字符串；长 hash 之类的字段不算分类
  return /^\d{1,10}$/.test(String(id).trim());
}
// 递归找"看起来像分类列表"的数组：上游可能把它放在 data、data.list、data.info.list 等任意层级。
function findClassRows(value, depth = 0) {
  if (!value || depth > 3) return null;
  if (Array.isArray(value)) {
    const hits = value.filter(looksLikeClass);
    if (hits.length) return hits;
    for (const item of value.slice(0, 6)) {
      const found = findClassRows(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof value === 'object') {
    for (const key of ['list', 'info', 'data', 'items', 'result', 'class_list', 'fm_list', 'tags', 'scene_list'])
      if (key in value) {
        const found = findClassRows(value[key], depth + 1);
        if (found) return found;
      }
    for (const child of Object.values(value).slice(0, 8)) {
      const found = findClassRows(child, depth + 1);
      if (found) return found;
    }
  }
  return null;
}
// 上游给的错误码/提示做成一行短文本，随诊断信息一起回传（不含任何用户数据）。
function upstreamNote(body) {
  const code = body?.error_code ?? body?.errcode ?? body?.status;
  const msg = typeof body?.msg === 'string' ? body.msg : typeof body?.message === 'string' ? body.message : '';
  return `${msg ? msg.slice(0, 40) : '无提示'}${code === undefined ? '' : `(code=${code})`}`;
}
// 只输出键名与数组长度，用于把"接口结构不符"变成可诊断的信息，不会带出任何值。
function shapeOf(value, depth = 0) {
  if (value === null || value === undefined) return String(value);
  if (Array.isArray(value)) {
    const sample = value[0] && typeof value[0] === 'object' && depth < 2 ? ':' + Object.keys(value[0]).slice(0, 6).join('|') : '';
    return `array(${value.length}${sample})`;
  }
  if (typeof value === 'object' && depth < 2) return `{${Object.keys(value).slice(0, 6).join('|')}}`;
  return typeof value;
}
function normalizeClasses(rows, kind) {
  return rows
    .map((row) => ({
      id: String(classId(row)).trim(),
      name: String(className(row)).trim(),
      cover: String(row?.img ?? row?.imgurl ?? row?.img_url ?? row?.cover ?? row?.pic ?? '').replace('{size}', '400'),
      kind,
      fmtype: Number(row?.fmtype ?? row?.fm_type ?? 2) || 2,
    }))
    .filter((row) => /^\d+$/.test(row.id) && row.name);
}

class Catalog {
  constructor(store, api) {
    this.store = store;
    this.api = api;
    this.rankCache = new Map();
    this.newSongCache = new Map();
    this.mvUrlCache = new Map();
    this.privilegeCache = new Map();
    this.pendingPrivileges = new Map();
  }
  /**
   * 查询列表歌曲的会员音质权益。只接受当前 NAS 用户已见过的歌曲 ID，
   * 并按 20 首一批调用上游；短时缓存和并发合并避免翻页/重渲染重复请求。
   */
  async trackPrivileges(user, platform, ids) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 50) throw new AppError('一次最多查询 50 首歌曲');
    const account = this.store.account(user, platform);
    const owner = `${user.uid}:${account?.cookie?.userid || 'guest'}:${account?.generation || 'no-generation'}`;
    const tracks = ids.map((id) => {
      if (typeof id !== 'string' || !id || id.length > 128) throw new AppError('歌曲编号无效');
      return this.store.track(user, id);
    });
    const entries = new Map();
    for (const track of tracks) {
      const hash = String(track.hash || '').toLowerCase();
      if (!/^[a-f0-9]{32}$/.test(hash)) continue;
      const key = `${owner}:${platform}:${hash}`;
      if (!entries.has(key)) entries.set(key, { key, hash, album_id: String(track.album_id || '0') });
    }

    const now = Date.now();
    const resolved = new Map();
    const pending = [];
    const missing = [];
    for (const entry of entries.values()) {
      const cached = this.privilegeCache.get(entry.key);
      if (cached && now - cached.time >= 0 && now - cached.time < PRIVILEGE_TTL) {
        this.privilegeCache.delete(entry.key);
        this.privilegeCache.set(entry.key, cached);
        resolved.set(entry.key, cached.value);
      } else {
        if (cached) this.privilegeCache.delete(entry.key);
        const inFlight = this.pendingPrivileges.get(entry.key);
        if (inFlight) pending.push(inFlight.then((value) => resolved.set(entry.key, value)));
        else missing.push(entry);
      }
    }

    const remember = (key, value) => {
      this.privilegeCache.delete(key);
      this.privilegeCache.set(key, { time: Date.now(), value });
      while (this.privilegeCache.size > PRIVILEGE_CACHE_MAX) this.privilegeCache.delete(this.privilegeCache.keys().next().value);
    };
    for (let offset = 0; offset < missing.length; offset += PRIVILEGE_BATCH_SIZE) {
      const batch = missing.slice(offset, offset + PRIVILEGE_BATCH_SIZE);
      const promise = (async () => {
        const body = await this.api.call(user, platform, 'privilege_lite', {
          hash: batch.map((entry) => entry.hash).join(','),
          album_id: batch.map((entry) => entry.album_id).join(','),
        });
        const rows = Array.isArray(body?.quality_vip) ? body.quality_vip : [];
        const byHash = new Map(rows.map((row) => [String(row?.hash || '').toLowerCase(), row]));
        const values = new Map();
        for (const entry of batch) {
          const row = byHash.get(entry.hash) || {};
          const value = {
            vip_qualities: Array.isArray(row.vip_qualities) ? row.vip_qualities.map(String) : [],
            free_qualities: Array.isArray(row.free_qualities) ? row.free_qualities.map(String) : [],
            free_listen: row.free_listen === true,
            quality_requirements: Array.isArray(row.qualities)
              ? row.qualities.filter((quality) => quality?.need_vip && !quality.obtainable).map((quality) => ({
                  quality: String(quality.quality || ''),
                  require_vip_type: String(quality.require_vip_type || 'concept'),
                }))
              : [],
          };
          values.set(entry.key, value);
          remember(entry.key, value);
        }
        return values;
      })();
      for (const entry of batch) {
        const waiting = promise.then((values) => values.get(entry.key));
        this.pendingPrivileges.set(entry.key, waiting);
        pending.push(waiting.then((value) => resolved.set(entry.key, value)));
      }
      promise.catch(() => {});
      promise.finally(() => {
        for (const entry of batch) if (this.pendingPrivileges.get(entry.key)) this.pendingPrivileges.delete(entry.key);
      }).catch(() => {});
    }
    await Promise.all(pending);

    return {
      privileges: tracks.map((track) => {
        const hash = String(track.hash || '').toLowerCase();
        const value = /^[a-f0-9]{32}$/.test(hash) ? resolved.get(`${owner}:${platform}:${hash}`) : null;
        return value
          ? { id: track.id, ...value }
          : { id: track.id, vip_qualities: [], free_qualities: [], free_listen: false, quality_requirements: [] };
      }),
    };
  }
  /** 找到「我喜欢」歌单；账号下没拉过歌单时先拉一次。 */
  async likedPlaylist(user, platform) {
    let liked = user.playlists.find((p) => p.platform === platform && /我喜欢/.test(p.name || ''));
    if (!liked) {
      await this.playlists(user, platform);
      liked = user.playlists.find((p) => p.platform === platform && /我喜欢/.test(p.name || ''));
    }
    if (!liked?.listid) throw new AppError('没有找到「我喜欢」歌单，请到歌单页刷新后重试', 404);
    return liked;
  }
  /**
   * 「我喜欢」的曲目索引：trackId → 歌单内 fileid，按平台分开存。
   * 收藏/移出按钮要判断每首歌在不在里面，列表和播放栏都要用，
   * 不能每次都拉全量歌单，所以按账号缓存一份索引，
   * 加入/移出时同步维护，超过 10 分钟或主动失效后重建。
   */
  async ensureFavIndex(user, platform, force = false) {
    this.api.requireLogin(user, platform);
    user.favIndexes = user.favIndexes || {};
    const cached = user.favIndexes[platform];
    const fresh = cached?.at && Date.now() - cached.at < 10 * 60e3;
    if (!force && fresh && cached.ids) return;
    const liked = await this.likedPlaylist(user, platform);
    const tracks = await this.playlistTracks(user, liked, true);
    const ids = {};
    for (const t of tracks) if (t.fileid) ids[t.id] = t.fileid;
    user.favIndexes[platform] = { at: Date.now(), ids };
    this.store.save(user);
  }
  favFileid(user, platform, trackId) {
    return Number(user.favIndexes?.[platform]?.ids?.[trackId] || 0);
  }
  /** 当前这首歌在不在「我喜欢」里（前端用它决定收藏按钮显示加号还是红心）。 */
  async favoriteStatus(user, platform, trackId) {
    await this.ensureFavIndex(user, platform);
    return { liked: this.favFileid(user, platform, trackId) > 0 };
  }
  /** 「我喜欢」里所有歌的 id，前端一次性拿去渲染列表与播放栏的红心。 */
  async favoriteIds(user, platform) {
    await this.ensureFavIndex(user, platform);
    return { ids: Object.keys(user.favIndexes[platform].ids) };
  }
  /**
   * 把一首歌加入「我喜欢」歌单。
   *
   * 上游 `playlist_tracks_add` 接受 `名称|hash|专辑id|mixsongid` 形式的歌曲描述，
   * 曲目信息取自 store 里已经记录过的 track（列表接口都会 remember），
   * 所以不需要前端再回传一堆字段。
   */
  async addToFavorites(user, platform, trackId) {
    this.api.requireLogin(user, platform);
    const track = user.tracks?.[trackId];
    if (!track || !track.hash) throw new AppError('这首歌还没有可用的音频信息，请先播放一次再收藏', 404);
    const liked = await this.likedPlaylist(user, platform);
    const data = `${track.filename || track.title || ''}|${track.hash}|${Number(track.album_id) || 0}|${Number(track.album_audio_id) || 0}`;
    const body = await this.api.call(user, platform, 'playlist_tracks_add', { listid: liked.listid, data });
    // 成功时 status=1；失败可能是 status=0 或带正的 error_code
    const errorCode = Number(body?.error_code || 0);
    if (body?.status === 0 || errorCode > 0) {
      const detail = body?.msg ?? body?.message;
      const text = typeof detail === 'string' ? detail : typeof detail?.message === 'string' ? detail.message : '';
      throw new AppError(text || `收藏失败（${errorCode || body?.status}）`, 502, 'FAVORITE_FAILED');
    }
    // 新条目的 fileid 上游没回传，作废索引让下次状态检查重建
    if (user.favIndexes?.[platform]) user.favIndexes[platform].at = 0;
    this.store.save(user);
    return { added: true, playlist: liked.name, title: track.title };
  }
  /** 把当前播放的歌从「我喜欢」里移出（红心开关的「取消收藏」方向）。 */
  async removeFromFavorites(user, platform, trackId) {
    this.api.requireLogin(user, platform);
    // 加入会作废索引，这里重建后才能拿到新条目的 fileid
    await this.ensureFavIndex(user, platform);
    const fileid = this.favFileid(user, platform, trackId);
    if (!fileid) throw new AppError('这首歌不在「我喜欢」里', 404);
    const liked = await this.likedPlaylist(user, platform);
    const body = await this.api.call(user, platform, 'playlist_tracks_del', { listid: liked.listid, fileids: String(fileid) });
    const errorCode = Number(body?.error_code || 0);
    if (body?.status === 0 || errorCode > 0) {
      const detail = body?.msg ?? body?.message;
      const text = typeof detail === 'string' ? detail : typeof detail?.message === 'string' ? detail.message : '';
      throw new AppError(text || `移出失败（${errorCode || body?.status}）`, 502, 'FAVORITE_REMOVE_FAILED');
    }
    if (user.favIndexes?.[platform]?.ids) {
      delete user.favIndexes[platform].ids[trackId];
      this.store.save(user);
    }
    return { removed: true, playlist: liked.name, title: user.tracks?.[trackId]?.title || '' };
  }
  /**
   * 把一首歌从用户歌单里移出。
   * 上游 `playlist_tracks_del` 按「歌单内的条目编号 fileid」定位，
   * 它随歌单曲目一起存进了 store，所以这里只需要歌单 id 和曲目 id。
   */
  async removeFromPlaylist(user, platform, playlistId, trackId) {
    this.api.requireLogin(user, platform);
    const playlist = user.playlists.find((p) => p.platform === platform && p.id === playlistId);
    if (!playlist?.listid) throw new AppError('歌单不存在或已失效', 404);
    const track = user.tracks?.[trackId];
    const fileid = Number(track?.fileid || 0);
    if (!fileid) throw new AppError('这首歌还没有歌单内编号，点一下「刷新歌曲」再试', 404);
    const body = await this.api.call(user, platform, 'playlist_tracks_del', { listid: playlist.listid, fileids: String(fileid) });
    const errorCode = Number(body?.error_code || 0);
    if (body?.status === 0 || errorCode > 0) {
      const detail = body?.msg ?? body?.message;
      const text = typeof detail === 'string' ? detail : typeof detail?.message === 'string' ? detail.message : '';
      throw new AppError(text || `移出失败（${errorCode || body?.status}）`, 502, 'PLAYLIST_REMOVE_FAILED');
    }
    return { removed: true, playlist: playlist.name, title: track.title };
  }
  async playlists(user, platform) {
    this.api.requireLogin(user, platform);
    const all = [],
      seen = new Set();
    for (let page = 1; page <= 100; page++) {
      const b = await this.api.call(user, platform, 'user_playlist', { page, pagesize: 100 });
      const rows = b.data?.info;
      if (!Array.isArray(rows)) throw new AppError('歌单接口返回格式异常', 502);
      let added = 0;
      for (const row of rows) {
        const id = `${platform}:${row.type || 0}:${row.listid}`;
        if (!seen.has(id)) {
          seen.add(id);
          all.push({
            id,
            listid: row.listid,
            type: row.type || 0,
            name: row.name || '未命名歌单',
            count: Number(row.count || row.songcount || 0),
            cover: String(row.pic || row.img || '').replace('{size}', '400'),
            platform,
            created: Number(row.type) === 0,
          });
          added++;
        }
      }
      if (rows.length < 100 || !added) break;
    }
    user.playlists = user.playlists.filter((x) => x.platform !== platform).concat(all);
    this.store.save(user);
    return all;
  }
  async playlistTracks(user, playlist, all = true, page = 1) {
    this.api.requireLogin(user, playlist.platform);
    if (playlist.count === 0) return [];
    const tracks = [],
      fingerprints = new Set();
    const pagesize = all ? 300 : 50;
    for (let p = page; p <= 1000; p++) {
      const b = await this.api.call(user, playlist.platform, 'playlist_track_all_new', {
        listid: playlist.listid,
        type: playlist.type,
        page: p,
        pagesize,
      });
      const d = b.data,
        rows = Array.isArray(d) ? d : d?.info || d?.songs || d?.list || b.info;
      if (!Array.isArray(rows)) throw new AppError('歌单歌曲响应格式异常', 502);
      if (!rows.length) break;
      const fingerprint = rows.map((r) => r.hash || r.filename).join('|');
      if (fingerprints.has(fingerprint)) throw new AppError('歌单分页返回重复，已停止，避免漏歌', 502);
      fingerprints.add(fingerprint);
      tracks.push(
        ...rows.map((x, i) => ({
          ...normalizeTrack(x, tracks.length + i),
          playlistId: playlist.id,
          playlistName: playlist.name,
          platform: playlist.platform,
        }))
      );
      if (!all || rows.length < pagesize || (playlist.count && tracks.length >= playlist.count)) break;
    }
    // Cloud playlists arrive oldest first. Reverse after collecting every page
    // so newly added songs also lead playback and download queues.
    tracks.reverse().forEach((track, index) => { track.index = index + 1; });
    this.store.remember(user, tracks);
    return tracks;
  }
  async ranks(user, platform, refresh = false) {
    const cached = this.rankCache.get(platform);
    if (!refresh && cached && Date.now() - cached.time < 60 * 60e3) return [newSongEntry, ...cached.rows];
    const b = await this.api.call(user, platform, 'rank_list', { withsong: 1 });
    const rows = b.data?.info || b.data?.list || b.data;
    if (!Array.isArray(rows)) throw new AppError('榜单接口返回格式异常', 502);
    const normalized = rows.map((r) => ({
      id: String(r.rankid || r.rank_id),
      name: r.rankname || r.rank_name || r.name,
      cover: String(r.imgurl || r.img || '').replace('{size}', '400'),
      description: r.intro || '',
      update: r.update_frequency || r.updatefrequency || '每日更新',
    }));
    this.rankCache.set(platform, { time: Date.now(), rows: normalized });
    return [newSongEntry, ...normalized];
  }
  async rankTracks(user, platform, rankid, page = 1, all = false) {
    const tracks = [];
    let total = 0;
    for (let p = page; p <= 100; p++) {
      const b = await this.api.call(user, platform, 'rank_audio', { rankid, page: p, pagesize: 50 });
      const rows = b.data?.songlist || b.data?.info || b.data?.list || [];
      total = Number(b.data?.total || rows.length);
      tracks.push(...rows.map((r, i) => ({ ...normalizeTrack(r, tracks.length + i), platform })));
      if (!all || rows.length < 50 || tracks.length >= total) break;
    }
    this.store.remember(user, tracks);
    return { tracks, total, page };
  }
  /** MV 播放地址：上游返回带签名的临时 MP4 地址，缓存 5 分钟。 */
  async mvUrl(user, platform, hash) {
    const key = String(hash).toUpperCase();
    const cached = this.mvUrlCache.get(key);
    if (cached && cached.url && Date.now() - cached.time < 5 * 60e3) return cached.url;
    const b = await this.api.call(user, platform, 'video_url', { hash: key });
    const entry = b.data?.[key.toLowerCase()] || b.data?.[key] || {};
    const url = String(entry.downurl || entry.backupdownurl?.[0] || '');
    if (!url) throw new AppError('这首歌暂时没有可播放的 MV', 404);
    this.mvUrlCache.set(key, { time: Date.now(), url });
    return url;
  }
  /** 新歌速递：上游按发行日分页返回，每页 30 首；结果缓存 10 分钟，曲目仍登记到当前用户。 */
  async newSongs(user, platform, page = 1) {
    const key = `${platform}:${page}`;
    const cached = this.newSongCache.get(key);
    let tracks;
    let total = cached?.total;
    if (cached && Date.now() - cached.time < 10 * 60e3) {
      tracks = cached.tracks;
    } else {
      const b = await this.api.call(user, platform, 'top_song', { type: 21608, page, pagesize: 30 });
      // 末页之后上游返回空对象而不是数组，按空列表处理
      const rows = Array.isArray(b.data) ? b.data : Array.isArray(b.data?.info) ? b.data.info : Array.isArray(b.data?.list) ? b.data.list : [];
      if (!rows.length && Number(b.status) !== 1) throw new AppError('新歌速递接口返回格式异常', 502);
      tracks = rows.map((r, i) => ({
        ...normalizeTrack(r, (page - 1) * 30 + i),
        platform,
        cover: String(r.album_sizable_cover || r.sizable_cover || r.img || '').replace('{size}', '400'),
        publishDate: String(r.publish_date || '').slice(0, 10),
        remark: String(r.album_audio_remark || '').slice(0, 60),
      }));
      total = Number(b.total || 0) || undefined;
      this.newSongCache.set(key, { time: Date.now(), tracks, total });
    }
    this.store.remember(user, tracks);
    return { tracks, page, total, more: tracks.length >= 30 };
  }
  /**
   * 每日推荐歌曲。
   *
   * 两个上游接口都靠 cookie 识别当前账号，这里不额外传 userid，避免覆盖登录态。
   * `everyday_recommend` 是文档化接口（每日推荐），返回结构异常或为空时再退到
   * `recommend_songs`（同一上游地址，但显式带 userid）。两边都拿不到就用明确的
   * 错误提示告诉用户，而不是返回空页面。
   */
  /**
   * 补齐列表里缺的元数据：时长，以及 album_audio_id / album_id。
   *
   * 每日推荐与红心 Radio（personal_fm）都不保证带时长：前者时好时坏，后者基本不给，
   * 列表就会整列显示 00:00。这里按 hash 批量查音频详情，只补空着的字段，查不到保持原样。
   * album_audio_id 顺带补上，歌词检索、红心反馈和下载都依赖它。
   */
  async enrichTracks(user, platform, tracks) {
    // 只在缺时长时才多查一次；album_audio_id 是顺带补的，不单独触发请求
    const missing = tracks.filter((t) => !t.duration && /^[A-F0-9]{32}$/.test(t.hash || ''));
    if (!missing.length) return tracks;
    const byHash = new Map();
    for (let i = 0; i < missing.length; i += 20) {
      try {
        const body = await this.api.call(user, platform, 'audio', { hash: missing.slice(i, i + 20).map((t) => t.hash).join(',') });
        for (const row of pickList(body?.data)) {
          const hash = String(row?.hash || row?.FileHash || '').toUpperCase();
          if (hash) byHash.set(hash, row);
        }
      } catch {
        // 补元数据是锦上添花，失败就让列表继续显示原样，不影响播放与下载
      }
    }
    for (const track of missing) {
      const row = byHash.get(track.hash);
      if (!row) continue;
      if (!track.duration) {
        const seconds = trackDuration(row);
        if (seconds > 0) track.duration = seconds;
      }
      if (!track.album_audio_id) {
        const mixId = Number(row.album_audio_id || row.mixsongid || row.mixSongID || 0);
        if (mixId) track.album_audio_id = mixId;
      }
      if ((!track.album_id || track.album_id === '0') && row.album_id) track.album_id = String(row.album_id);
      if (!track.album) {
        const album = row.album_name || row.album_info?.album_name;
        if (album) track.album = String(album);
      }
    }
    return tracks;
  }
  async recommendTracks(user, platform) {
    this.api.requireLogin(user, platform);
    const failures = [];
    for (const method of ['everyday_recommend', 'recommend_songs']) {
      let body;
      try {
        body = await this.api.call(user, platform, method, { platform: 'android' });
      } catch (error) {
        failures.push(`${method}：${error.message}`);
        continue;
      }
      const data = body?.data;
      const rows = data?.song_list || data?.info || data?.songs || data?.list || data?.songlist;
      if (!Array.isArray(rows)) {
        failures.push(`${method}：响应缺少歌曲列表`);
        continue;
      }
      const tracks = [],
        seen = new Set();
      for (const row of rows) {
        const track = normalizeTrack(row, tracks.length);
        const key = track.hash || track.id;
        if (seen.has(key)) continue;
        seen.add(key);
        tracks.push({ ...track, platform });
      }
      if (!tracks.length) {
        failures.push(`${method}：返回空列表`);
        continue;
      }
      await this.enrichTracks(user, platform, tracks);
      this.store.remember(user, tracks);
      return { tracks, total: tracks.length, source: method };
    }
    throw new AppError(`每日推荐暂时不可用（${failures.join('；') || '没有可用接口'}）`, 502, 'RECOMMEND_UNAVAILABLE');
  }
  /**
   * 分类列表（红心 Radio / 热门 / 运动 / 出行 / 睡前…）。
   *
   * 上游有三套可能给到这批名字：`fm_class`（class_fm_song）、`fm_recommend`（rcmd_list）
   * 和 `scene_lists`（场景音乐）。前两者用 fmid 取歌，场景用 scene_id，所以结果带 kind，
   * 前端据此选择取歌接口。都取不到时不报错，而是把上游结构与错误码摘要带回去，
   * 让页面能直接显示"哪里不对"，而不是静默只剩两个来源。
   */
  async radioClasses(user, platform) {
    const failures = [];
    for (const [method, kind] of [
      ['fm_class', 'fm'],
      ['fm_recommend', 'fm'],
      ['scene_lists', 'scene'],
    ]) {
      let body;
      try {
        body = await this.api.call(user, platform, method, {});
      } catch (error) {
        failures.push(`${method}: ${error.message}`);
        continue;
      }
      const rows = findClassRows(body?.data);
      const classes = rows ? normalizeClasses(rows, kind) : [];
      if (classes.length) return { classes, source: method, diagnostic: '' };
      failures.push(`${method}: ${upstreamNote(body)} data=${shapeOf(body?.data)} body=${shapeOf(body)}`);
    }
    return { classes: [], source: '', diagnostic: failures.join('；') };
  }
  /** 场景音乐分类下的歌曲（kind=scene 时使用）。 */
  async sceneTracks(user, platform, sceneId, page = 1) {
    const id = String(sceneId ?? '').trim();
    if (!/^\d{1,10}$/.test(id)) throw new AppError('场景编号无效');
    // scene_music 只需要 scene_id + 分页，不像 scene/audio/list 还要求 module_id/tag
    const body = await this.api.call(user, platform, 'scene_music', { id, page, pagesize: 30 });
    const rows = pickList(body?.data).filter(looksLikeSong);
    if (!rows.length) throw new AppError('这个场景暂时没有返回歌曲', 502, 'SCENE_EMPTY');
    const tracks = [],
      seen = new Set();
    for (const row of rows) {
      const track = normalizeTrack(row, tracks.length);
      const key = track.hash || track.id;
      if (seen.has(key)) continue;
      seen.add(key);
      tracks.push({ ...track, platform });
    }
    await this.enrichTracks(user, platform, tracks);
    this.store.remember(user, tracks);
    return { sceneId: id, tracks, total: tracks.length, page: Math.max(1, Number(page) || 1) };
  }  /** 从分类接口里取出某个 fmid 自带的歌曲（只在 fm_songs 拿不到歌时兜底用）。 */
  async classSongs(user, platform, id) {
    const body = await this.api.call(user, platform, 'fm_class', {});
    const row = (findClassRows(body?.data) || []).find((r) => String(classId(r)) === String(id));
    if (!row) return [];
    const songs = [];
    if (looksLikeSong(row)) songs.push(row);
    for (const key of ['songs', 'song_list', 'songlist', 'audios', 'list', 'info'])
      if (Array.isArray(row[key])) for (const item of row[key]) if (looksLikeSong(item)) songs.push(item);
    return songs;
  }
  /** 某个电台分类下的歌曲，offset 为偏移量，用于「换一批」。 */
  async radioTracks(user, platform, fmid, offset = 0, size = 20, options = {}) {
    const id = String(fmid ?? '').trim();
    if (!/^\d{1,10}$/.test(id)) throw new AppError('电台编号无效');
    const start = Math.max(0, Number(offset) || 0);
    const fmtype = Number(options.fmtype) || 2;
    const limit = Math.min(50, Math.max(1, Number(size) || 20));
    // 首批取歌时上游对 offset 的约定不一致：有的版本认 -1（fm_songs 会把 0 变成 -1），
    // 有的版本要显式 0。空结果时换一组参数再试，别让"分类有、歌曲永远空"。
    const attempts =
      start === 0
        ? [
            { type: fmtype, offset: 0 },
            { type: fmtype, offset: '0' },
            { type: fmtype === 2 ? 1 : 2, offset: 0 },
          ]
        : [{ type: fmtype, offset: start }];
    let rows = [];
    for (const attempt of attempts) {
      const body = await this.api.call(user, platform, 'fm_songs', { fmid: id, type: attempt.type, offset: attempt.offset, size: limit });
      // fm_songs 可能按 fmid 分组返回（每组带 songs），也可能直接给歌曲数组。
      const found = [];
      for (const group of pickList(body?.data)) {
        if (looksLikeSong(group)) found.push(group);
        else found.push(...pickList(group).filter(looksLikeSong));
      }
      if (found.length) {
        rows = found;
        break;
      }
    }
    // 最后的兜底：class_fm_song 有些版本会把歌曲直接挂在分类行下面，
    // 这时分类能显示但 fm_songs 拿不到歌，就从分类接口里把这一组的歌取出来。
    if (!rows.length) rows = await this.classSongs(user, platform, id);
    const tracks = [],
      seen = new Set();
    for (const row of rows) {
      const track = normalizeTrack(row, tracks.length);
      const key = track.hash || track.id;
      if (seen.has(key)) continue;
      seen.add(key);
      tracks.push({ ...track, platform });
    }
    // 把编号与类型带进提示，出问题时能直接照着排查是哪个电台
    if (!tracks.length) throw new AppError(`这个电台（编号 ${id}，类型 ${fmtype}）暂时没有返回歌曲`, 502, 'RADIO_EMPTY');
    await this.enrichTracks(user, platform, tracks);
    this.store.remember(user, tracks);
    return { fmid: id, fmtype, tracks, total: tracks.length, offset: start };
  }
  /**
   * 红心 Radio：真正按「你红心过/反复播放的歌」做连续推荐。
   * 首次拉取传 action=login；续播传上一首的 hash/songid/playtime；
   * click_red / garbage / black_singer 等反馈也走这里。
   */
  async redRadio(user, platform, options = {}) {
    this.api.requireLogin(user, platform);
    const params = {
      mode: 'normal',
      action: options.action || 'login',
      remain_songcnt: Math.max(0, Number(options.remain) || 0),
      is_overplay: options.overplay ? 1 : 0,
    };
    for (const key of ['hash', 'songid', 'playtime', 'cur_mark', 'song_pool_id'])
      if (options[key] !== undefined && options[key] !== '') params[key] = options[key];
    const body = await this.api.call(user, platform, 'personal_fm', params);
    const rows = pickList(body?.data).filter(looksLikeSong);
    if (!rows.length) throw new AppError('红心 Radio 暂时没有返回歌曲', 502, 'RED_RADIO_EMPTY');
    const tracks = [],
      seen = new Set();
    for (const row of rows) {
      const track = normalizeTrack(row, tracks.length);
      const key = track.hash || track.id;
      if (seen.has(key)) continue;
      seen.add(key);
      // cur_mark 是上游给的推荐标记，后续红心/不喜欢反馈要原样带回。
      tracks.push({ ...track, platform, ...(row.cur_mark ? { cur_mark: String(row.cur_mark) } : {}) });
    }
    // personal_fm 基本不返回时长与 album_audio_id，不补的话红心 Radio 整列 00:00
    await this.enrichTracks(user, platform, tracks);
    this.store.remember(user, tracks);
    return { tracks, total: tracks.length, mode: 'normal', action: params.action };
  }
  /**
   * 红心 / 不喜欢反馈。上游没有独立的单曲收藏接口，红心与「不喜欢」都通过
   * 私人 FM 的 action 通道提交，所以只在已拿到 cur_mark 的推荐流里最可靠。
   */
  async redFeedback(user, platform, options = {}) {
    this.api.requireLogin(user, platform);
    const actions = ['click_red', 'cancel_red', 'garbage', 'cancel_garbage', 'black_singer', 'cancel_black_singer'];
    const action = String(options.action || '');
    if (!actions.includes(action)) throw new AppError('不支持的红心操作');
    const params = { mode: 'normal', action, remain_songcnt: 0, is_overplay: 0 };
    for (const key of ['hash', 'songid', 'cur_mark']) if (options[key] !== undefined && options[key] !== '') params[key] = options[key];
    await this.api.call(user, platform, 'personal_fm', params);
    return { action, ok: true };
  }
  async search(user, platform, keyword, page = 1) {
    if (!keyword.trim()) return { tracks: [], total: 0, page };
    let b;
    try {
      b = await this.api.call(user, platform, 'search', { keyword, page, pagesize: 50 });
    } catch (first) {
      const url = new URL('https://songsearch.kugou.com/song_search_v2');
      url.search = new URLSearchParams({
        keyword,
        page: String(page),
        pagesize: '50',
        platform: 'WebFilter',
        filter: '2',
        iscorrection: '1',
        privilege_filter: '0',
      });
      const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
      b = await response.json();
      if (!response.ok || b.status === 0) throw first;
    }
    const rows = b.data?.lists || b.data?.info || b.data?.songs || [];
    if (!Array.isArray(rows)) throw new AppError('搜索接口响应异常', 502);
    const tracks = rows.map((r, i) => ({ ...normalizeTrack(r, (page - 1) * 50 + i), platform }));
    this.store.remember(user, tracks);
    return { tracks, total: Number(b.data?.total || tracks.length), page };
  }
}
module.exports = { Catalog };
