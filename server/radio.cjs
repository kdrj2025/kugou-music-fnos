'use strict';

// 网络电台：公共目录（Radio Browser）+ 收藏电台（本地 JSON 持久化）+ m3u/pls 解析。
// 音频统一走 /radio/stream 服务端代理，避免 https 页面加载 http 流被浏览器拦截。

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://de2.api.radio-browser.info',
  'https://fi1.api.radio-browser.info',
  'https://nl1.api.radio-browser.info',
];
const VERSION = require('../package.json').version;
const UA = `kugou-music-fnos/${VERSION} (+fnOS app; radio client)`;
const TTL_MS = 5 * 60 * 1000;
const cache = new Map();

// 默认预置台只放实测能出声的（央广官方流 + Radio Paradise），
// 更多频道走「国内电台」标签（央广网官方频道表）和「公共目录」
const FEATURED = [
  { name: '中国之声', url: 'http://ngcdn001.cnr.cn/live/zgzs/index.m3u8', country: '中国', tags: ['新闻', '央广'], codec: 'HLS' },
  { name: '经济之声', url: 'http://ngcdn002.cnr.cn/live/jjzs/index.m3u8', country: '中国', tags: ['财经', '央广'], codec: 'HLS' },
  { name: 'Radio Paradise', url: 'https://stream.radioparadise.com/mp3-128', country: '美国', tags: ['综合'], bitrate: 128, codec: 'MP3' },
];

function cached(key) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  return null;
}

function remember(key, value) {
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 200) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, 50);
    for (const [k] of oldest) cache.delete(k);
  }
  return value;
}

/* —— 收藏存储 —— */
function dataFile() {
  const dir = process.env.TRIM_PKGVAR || path.join(process.cwd(), '.data');
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    /* ignore */
  }
  return path.join(dir, 'radio-stations.json');
}

function readAll() {
  try {
    const raw = JSON.parse(fs.readFileSync(dataFile(), 'utf8'));
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

function writeAll(data) {
  try {
    fs.writeFileSync(dataFile(), JSON.stringify(data, null, 2));
  } catch {
    /* ignore */
  }
}

function publicView(station) {
  if (!station) return null;
  return {
    id: station.id,
    name: station.name,
    url: station.url,
    country: station.country || '',
    tags: Array.isArray(station.tags) ? station.tags : String(station.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
    bitrate: Number(station.bitrate) || 0,
    codec: station.codec || '',
    favicon: station.favicon || '',
    homepage: station.homepage || '',
    source: station.source || 'user',
  };
}

// 早期版本预置的第三方直播流（qtfm / qingting）源站已大面积失效，留着只会占着预置键
const DEAD_FEATURED = /qtfm\.cn|qingting\.fm/i;

function listStations(userId) {
  const all = readAll();
  const key = String(userId);
  if (!Array.isArray(all[key])) {
    all[key] = FEATURED.map((s, i) => ({
      ...s,
      id: 'st-' + crypto.createHash('sha1').update(key + s.url + i).digest('hex').slice(0, 10),
      source: 'featured',
    }));
    writeAll(all);
  }
  // 只清理我们自己预置的失效台，用户手动添加的一律保留
  const kept = all[key].filter((s) => !(s.source === 'featured' && DEAD_FEATURED.test(String(s.url || ''))));
  if (kept.length !== all[key].length) {
    all[key] = kept;
    writeAll(all);
  }
  return all[key].map(publicView);
}

function saveStations(userId, list) {
  const all = readAll();
  all[String(userId)] = list;
  writeAll(all);
  return list.map(publicView);
}

function normalizeHttpUrl(input) {
  const raw = String(input || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return '';
    return u.toString();
  } catch {
    return '';
  }
}

function addStation(userId, payload) {
  const url = normalizeHttpUrl(payload.url || payload.streamUrl);
  if (!url) throw new Error('请填写有效的流地址（http/https）');
  let name = String(payload.name || '').trim().slice(0, 60);
  if (!name) {
    try {
      name = new URL(url).hostname || '未命名电台';
    } catch {
      name = '未命名电台';
    }
  }
  const list = listStations(userId);
  if (list.some((s) => s.url === url)) throw new Error('这个流地址已经在收藏里了');
  const station = {
    id: 'st-' + crypto.randomBytes(6).toString('hex'),
    name,
    url,
    country: String(payload.country || '').slice(0, 30),
    tags: Array.isArray(payload.tags) ? payload.tags.slice(0, 6) : String(payload.tags || '').split(',').map((t) => t.trim()).filter(Boolean).slice(0, 6),
    bitrate: Number(payload.bitrate) || 0,
    codec: String(payload.codec || '').slice(0, 12),
    favicon: String(payload.favicon || '').slice(0, 500),
    homepage: String(payload.homepage || '').slice(0, 500),
    source: payload.source === 'radio-browser' ? 'radio-browser' : 'user',
  };
  saveStations(userId, list.concat([station]));
  return publicView(station);
}

function updateStation(userId, id, patch) {
  const list = listStations(userId);
  const index = list.findIndex((s) => s.id === id);
  if (index < 0) throw new Error('电台不存在');
  const next = { ...list[index] };
  if (patch.name !== undefined) next.name = String(patch.name).trim().slice(0, 60) || next.name;
  if (patch.url !== undefined) {
    const url = normalizeHttpUrl(patch.url);
    if (!url) throw new Error('流地址无效');
    next.url = url;
  }
  if (patch.tags !== undefined) next.tags = Array.isArray(patch.tags) ? patch.tags.slice(0, 6) : String(patch.tags).split(',').map((t) => t.trim()).filter(Boolean).slice(0, 6);
  if (patch.favicon !== undefined) next.favicon = String(patch.favicon || '').slice(0, 500);
  if (patch.homepage !== undefined) next.homepage = String(patch.homepage || '').slice(0, 500);
  list[index] = next;
  saveStations(userId, list);
  return publicView(next);
}

function removeStation(userId, id) {
  const list = listStations(userId);
  const next = list.filter((s) => s.id !== id);
  if (next.length === list.length) return false;
  saveStations(userId, next);
  return true;
}

/* —— 播放列表解析 —— */
const isHlsUrl = (url) => /\.m3u8(\?|$)/i.test(url) || /\/hls\//i.test(url);
const looksLikePlaylistUrl = (url) => /\.(m3u|m3u8|pls)(\?|$)/i.test(url) || /[?&](format|type)=(m3u|pls)\b/i.test(url);

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: '*/*' },
    redirect: 'follow',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`播放列表读取失败（HTTP ${response.status}）`);
  return (await response.text()).slice(0, 200000);
}

function parsePlaylistBody(text, baseUrl) {
  const out = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || /^\[.*\]$/.test(line)) continue;
    const fileLine = /^File\d+\s*=\s*(.+)$/i.exec(line);
    let value;
    if (fileLine) value = fileLine[1].trim();
    else if (/^[A-Za-z][A-Za-z0-9_]*\s*=/.test(line)) continue; // NumberOfEntries= / Title1= 等
    else value = line;
    if (!/^https?:\/\//i.test(value)) {
      try {
        value = new URL(value, baseUrl).toString();
      } catch {
        continue;
      }
    }
    if (!/^https?:\/\/\S+$/i.test(value) || /\]$/.test(value)) continue;
    out.push(value);
  }
  return out;
}

/* —— 单源可用性检测：在 NAS 本机网络下测，判断这个台在用户自己家能不能出声 —— */
// 只读响应开头几 KB：直播流会一直往下推，读满会卡住
async function readHead(response, max = 8192) {
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  while (total < max) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(Buffer.from(value));
    total += value.length;
  }
  try {
    await reader.cancel();
  } catch {
    /* 服务端直接断开时忽略 */
  }
  return Buffer.concat(chunks).subarray(0, max);
}

const PROBE_HEADERS = { 'User-Agent': UA, Accept: '*/*', 'Icy-MetaData': '1' };

async function probeOnce(url, timeout) {
  const res = await fetch(url, {
    headers: PROBE_HEADERS,
    redirect: 'follow',
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok && res.status !== 206) throw new Error(`HTTP ${res.status}`);
  const contentType = res.headers.get('content-type') || '';
  const head = await readHead(res, 8192);
  return { res, contentType, text: head.toString('utf8') };
}

function firstMediaLine(text) {
  return text.split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith('#')) || '';
}

async function check(rawUrl, { timeout = 9000 } = {}) {
  const url = normalizeHttpUrl(rawUrl);
  if (!url) return { ok: false, detail: '地址无效' };
  try {
    let first;
    try {
      first = await probeOnce(url, timeout);
    } catch (error) {
      // CDN 偶发 5xx，重试一次再判，避免把能播的台误判成失效
      if (!/^HTTP 5\d\d$/.test(error?.message || '')) throw error;
      await new Promise((resolve) => setTimeout(resolve, 900));
      first = await probeOnce(url, timeout);
    }
    const isPlaylist = /^\s*#EXTM3U/.test(first.text) || /mpegurl/i.test(first.contentType);
    if (!isPlaylist) return { ok: true, detail: first.contentType.split(';')[0] || 'stream' };

    // HLS：主列表 → 子列表 → 第一个分片，三步都通才算真能播
    let base = url;
    let text = first.text;
    const seen = new Set([url]);
    for (let depth = 0; depth < 3; depth++) {
      const line = firstMediaLine(text);
      if (!line) return { ok: false, detail: '播放列表为空' };
      const next = new URL(line, base).toString();
      // 有的源在被限制时会返回一个指向自己的列表，无限循环
      if (seen.has(next)) return { ok: false, detail: '播放列表循环（源可能失效或受限）' };
      seen.add(next);
      const step = await probeOnce(next, timeout);
      const stillPlaylist = /^\s*#EXTM3U/.test(step.text) || /mpegurl/i.test(step.contentType);
      if (!stillPlaylist) return { ok: true, detail: step.contentType.split(';')[0] || 'stream' };
      base = next;
      text = step.text;
    }
    return { ok: false, detail: '播放列表层级过深' };
  } catch (error) {
    const name = error?.name || '';
    if (name === 'TimeoutError' || name === 'AbortError') return { ok: false, detail: '超时' };
    if (name === 'TypeError') return { ok: false, detail: '连不上（域名或网络）' };
    return { ok: false, detail: error?.message || '检测失败' };
  }
}

async function resolveStream(inputUrl) {
  const url = normalizeHttpUrl(inputUrl);
  if (!url) throw new Error('流地址无效，需为 http(s) 链接');
  // HLS（m3u8）交给前端 hls.js 播放：服务端只做播放列表改写和分片转发
  if (isHlsUrl(url)) return url;
  if (!looksLikePlaylistUrl(url)) return url;
  const text = await fetchText(url);
  const candidates = parsePlaylistBody(text, url);
  if (!candidates.length) throw new Error('播放列表里没有可用的音频地址');
  const pick = (list) => list.find((u) => !looksLikePlaylistUrl(u)) || list.find((u) => looksLikePlaylistUrl(u)) || '';
  let chosen = pick(candidates);
  if (!chosen && candidates[0] && candidates[0] !== url) {
    try {
      const nested = parsePlaylistBody(await fetchText(candidates[0]), candidates[0]);
      chosen = pick(nested) || '';
    } catch {
      /* ignore */
    }
  }
  if (!chosen) chosen = candidates[0];
  return chosen;
}

/* —— 公共目录 —— */
async function call(pathname, params) {
  let lastError;
  for (const base of MIRRORS) {
    try {
      const url = new URL(base + pathname);
      for (const [key, value] of Object.entries(params || {})) {
        if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
      }
      const response = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('unexpected payload');
      return data;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('radio directory unreachable');
}

function normalizeStation(station) {
  const url = String(station.url_resolved || station.url || '');
  const tags = String(station.tags || '').split(',').map((t) => t.trim()).filter(Boolean).slice(0, 4);
  return {
    id: `rb-${station.stationuuid}`,
    name: String(station.name || '').trim() || '未命名电台',
    url,
    country: String(station.country || station.countrycode || '').trim(),
    tags,
    bitrate: Number(station.bitrate) || 0,
    codec: String(station.codec || '').toUpperCase(),
    favicon: String(station.favicon || ''),
    votes: Number(station.votes) || 0,
    clicks: Number(station.clickcount) || 0,
  };
}

function playable(station) {
  const url = String(station.url_resolved || station.url || '');
  if (!/^https?:\/\//i.test(url)) return false;
  return true;
}

function dedupe(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const key = item.url.replace(/\/+$/, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

async function search({ q = '', tag = '', countrycode = '', limit = 30, offset = 0, order = 'clickcount' } = {}) {
  const query = String(q || '').trim().slice(0, 60);
  const n = Math.max(1, Math.min(60, Number(limit) || 30));
  const off = Math.max(0, Math.min(2000, Number(offset) || 0));
  const key = `s:${query}:${tag}:${countrycode}:${n}:${off}:${order}`;
  const hit = cached(key);
  if (hit) return hit;
  const raw = await call('/json/stations/search', {
    name: query,
    tag: tag || undefined,
    countrycode: countrycode || undefined,
    limit: n * 2,
    offset: off,
    hidebroken: 'true',
    order,
    reverse: 'true',
  });
  const stations = dedupe(raw.filter(playable).map(normalizeStation)).slice(0, n);
  return remember(key, { stations, source: 'directory', notice: stations.length ? '' : '没有匹配的可播电台，换个关键词试试。' });
}

async function hot({ scope = 'hot', limit = 30, offset = 0 } = {}) {
  const n = Math.max(1, Math.min(60, Number(limit) || 30));
  if (scope === 'cn') {
    return search({ countrycode: 'CN', limit: n, offset, order: 'clickcount' });
  }
  const key = `h:${n}`;
  const hit = cached(key);
  if (hit) return hit;
  const raw = await call(`/json/stations/topclick/${n}`, { hidebroken: 'true' });
  const stations = dedupe(raw.filter(playable).map(normalizeStation)).slice(0, n);
  return remember(key, { stations, source: 'directory' });
}

/* —— 国内电台：央广网官方节目单 —— */
// 央广网自己维护的频道地址表（含“高品质/流畅”两档），比第三方转载的列表可靠
const CNR_STREAMS = 'https://www.cnr.cn/css2017/js/flash/streams.json';
const CNR_FALLBACK = [
  { name: '中国之声', url: 'http://ngcdn001.cnr.cn/live/zgzs/index.m3u8', tags: ['新闻'] },
  { name: '经济之声', url: 'http://ngcdn002.cnr.cn/live/jjzs/index.m3u8', tags: ['财经'] },
];

async function china({ limit = 40 } = {}) {
  const key = 'cnr';
  const hit = cached(key);
  if (hit) return hit;
  let radios = [];
  try {
    const response = await fetch(CNR_STREAMS, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    radios = Array.isArray(data?.radios) ? data.radios : [];
  } catch {
    /* 走内置兜底 */
  }
  const stations = [];
  const seen = new Set();
  const push = (name, url, tags) => {
    const u = normalizeHttpUrl(url);
    if (!u || seen.has(u)) return;
    seen.add(u);
    stations.push({
      id: 'cnr-' + crypto.createHash('sha1').update(u).digest('hex').slice(0, 10),
      name: String(name).trim().slice(0, 40) || '央广频道',
      url: u,
      country: '中国',
      tags: Array.isArray(tags) ? tags : [],
      bitrate: 0,
      codec: /m3u8/i.test(u) ? 'HLS' : '',
      favicon: '',
      homepage: 'https://www.cnr.cn/',
      source: 'cnr',
    });
  };
  for (const radio of radios) {
    const streams = Array.isArray(radio?.streams) ? radio.streams : [];
    // 优先“高品质”，没有再取“流畅”
    const best = streams.find((s) => /高品质/.test(s?.streamName || '')) || streams[0];
    if (best?.url) push(radio.channelName, best.url, ['央广']);
  }
  if (!stations.length) for (const s of CNR_FALLBACK) push(s.name, s.url, s.tags);
  return remember(key, { stations: stations.slice(0, Math.max(1, Math.min(60, Number(limit) || 40))), source: 'cnr' });
}

/* —— 内置电台库：手工整理的直播流清单，按分组检索 —— */
// 清单里的地址来自公开的电台流汇总，已剔除纯视频频道（音频播放器放不了）
const CATALOG_FILE = path.join(__dirname, 'radio-catalog.json');
let catalogCache = null;

function loadCatalog() {
  if (catalogCache) return catalogCache;
  let rows = [];
  try {
    rows = JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8'));
  } catch {
    rows = [];
  }
  catalogCache = (Array.isArray(rows) ? rows : [])
    .filter((r) => r && typeof r.url === 'string' && /^https?:\/\//i.test(r.url))
    .map((r) => ({
      id: 'cat-' + crypto.createHash('sha1').update(r.url).digest('hex').slice(0, 10),
      name: String(r.name || '').trim().slice(0, 40) || '电台',
      url: r.url,
      country: '中国',
      tags: [String(r.group || '其他')],
      bitrate: 0,
      codec: /\.m3u8(\?|$)/i.test(r.url) ? 'HLS' : '',
      favicon: '',
      homepage: '',
      source: 'catalog',
      group: String(r.group || '其他'),
    }));
  return catalogCache;
}

function catalog({ group, q, offset = 0, limit = 60 } = {}) {
  const all = loadCatalog();
  const kw = String(q || '').trim().toLowerCase();
  const g = String(group || '').trim();
  const hit = all.filter((s) => (!g || g === '全部' || s.group === g) && (!kw || s.name.toLowerCase().includes(kw)));
  const start = Math.max(0, Number(offset) || 0);
  const size = Math.max(1, Math.min(120, Number(limit) || 60));
  const order = ['央广', '国际台', '香港', '台湾', '省市台', '海外', '电视伴音'];
  const groups = ['全部', ...order.filter((name) => all.some((s) => s.group === name))];
  return {
    stations: hit.slice(start, start + size).map(publicView),
    total: hit.length,
    offset: start,
    groups,
    source: 'catalog',
  };
}

module.exports = {
  featured: () => FEATURED.map((s) => publicView({ ...s, id: 'ft-' + crypto.createHash('sha1').update(s.url).digest('hex').slice(0, 10) })),
  listStations,
  addStation,
  updateStation,
  removeStation,
  resolveStream,
  search,
  hot,
  china,
  catalog,
  check,
};
