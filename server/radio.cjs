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

const FEATURED = [
  { name: 'CNR-1 中国之声', url: 'https://lhttp.qtfm.cn/live/15318317/64k.mp3', country: '中国', tags: ['新闻', '谈话'], bitrate: 64, codec: 'MP3' },
  { name: '清晨音乐台', url: 'https://lhttp.qingting.fm/live/4915/64k.mp3', country: '中国', tags: ['轻音乐'], bitrate: 64, codec: 'MP3' },
  { name: '怀集音乐之声', url: 'https://lhttp.qingting.fm/live/4804/64k.mp3', country: '中国', tags: ['音乐'], bitrate: 64, codec: 'MP3' },
  { name: '两广之声音乐台', url: 'https://lhttp.qtfm.cn/live/20500149/64k.mp3', country: '中国', tags: ['音乐', '粤语'], bitrate: 64, codec: 'MP3' },
  { name: '50首经典古典音乐', url: 'https://lhttp-hw.qtfm.cn/live/5022308/64k.mp3', country: '中国', tags: ['古典'], bitrate: 64, codec: 'MP3' },
  { name: '江苏经典流行音乐广播', url: 'https://lhttp.qtfm.cn/live/4938/64k.mp3', country: '中国', tags: ['流行'], bitrate: 64, codec: 'MP3' },
  { name: '上海动感 101', url: 'https://lhttp.qingting.fm/live/274/64k.mp3', country: '中国', tags: ['流行', '舞曲'], bitrate: 64, codec: 'MP3' },
  { name: '北京交通广播', url: 'https://lhttp.qingting.fm/live/336/64k.mp3', country: '中国', tags: ['交通', '谈话'], bitrate: 64, codec: 'MP3' },
  { name: 'Fm891 线上音乐台', url: 'https://lhttp.qtfm.cn/live/20500215/64k.mp3', country: '中国', tags: ['音乐'], bitrate: 64, codec: 'MP3' },
  { name: 'SomaFM Groove Salad', url: 'https://ice1.somafm.com/groovesalad-128-mp3', country: '美国', tags: ['氛围'], bitrate: 128, codec: 'MP3', favicon: 'https://somafm.com/img3/groovesalad-400.jpg' },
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

async function resolveStream(inputUrl) {
  const url = normalizeHttpUrl(inputUrl);
  if (!url) throw new Error('流地址无效，需为 http(s) 链接');
  if (!looksLikePlaylistUrl(url)) {
    if (isHlsUrl(url)) throw new Error('该电台是 HLS 流，当前播放器不支持，请换台');
    return url;
  }
  const text = await fetchText(url);
  const candidates = parsePlaylistBody(text, url);
  if (!candidates.length) throw new Error('播放列表里没有可用的音频地址');
  const pick = (list) => list.find((u) => !isHlsUrl(u) && !looksLikePlaylistUrl(u)) || list.find((u) => looksLikePlaylistUrl(u) && !isHlsUrl(u)) || '';
  let chosen = pick(candidates);
  if (!chosen && candidates[0] && candidates[0] !== url) {
    try {
      const nested = parsePlaylistBody(await fetchText(candidates[0]), candidates[0]);
      chosen = pick(nested) || '';
    } catch {
      /* ignore */
    }
  }
  if (!chosen) {
    if (candidates.some(isHlsUrl)) throw new Error('该电台是 HLS 流，当前播放器不支持，请换台');
    chosen = candidates[0];
  }
  if (isHlsUrl(chosen)) throw new Error('该电台是 HLS 流，当前播放器不支持，请换台');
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
  if (isHlsUrl(url)) return false;
  if (Number(station.hls) === 1) return false;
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

module.exports = {
  featured: () => FEATURED.map((s) => publicView({ ...s, id: 'ft-' + crypto.createHash('sha1').update(s.url).digest('hex').slice(0, 10) })),
  listStations,
  addStation,
  updateStation,
  removeStation,
  resolveStream,
  search,
  hot,
};
