'use strict';

// 播客：iTunes 搜索 + RSS 解析 + 单集播放（音频经 /podcast/stream 代理）。
// 国内多数播客（喜马拉雅 / 小宇宙托管 / fireside）对桌面 UA 有防盗链，
// 实测 iPhone Safari UA 可正常拿到 206 分段音频，因此统一使用该 UA 抓取与代理。

const crypto = require('node:crypto');

const IOS_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

const TTL_MS = 30 * 60 * 1000;
const cache = new Map();

// 精选：均实测 feed 可解析、首集可 206 播放（2026-12 校验）
const FEATURED = [
  { name: '日谈公园', feed: 'http://www.ximalaya.com/album/5574153.xml', tag: '人文 · 闲聊' },
  { name: '故事FM', feed: 'https://feeds.storyfm.cn/storyfm.xml', tag: '亲历者自述' },
  { name: '文化有限', feed: 'https://s1.proxy.wavpub.com/weknownothing.xml', tag: '读书 · 聊天' },
  { name: '声东击西', feed: 'https://feeds.fireside.fm/shengdongjixi/rss', tag: '科技 · 社会' },
  { name: '天才捕手FM', feed: 'https://s1.proxy.wavpub.com/storyhunting.xml', tag: '职业故事' },
  { name: '说归说', feed: 'https://papi.qingting.fm/podcast/channels/10151', tag: '谈话 · 生活' },
  { name: '垂直入戏', feed: 'https://feeds.storyfm.cn/dive-in.xml', tag: '影视 · 故事' },
  { name: '地球真好玩', feed: 'https://feeds.ritanbbpark.com/rtgy-dqzhw.xml', tag: '旅行 · 自然' },
];

function cached(key) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  return null;
}

function remember(key, value) {
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 120) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, 30);
    for (const [k] of oldest) cache.delete(k);
  }
  return value;
}

function normalizeHttpUrl(input) {
  try {
    const u = new URL(String(input || '').trim());
    if (!/^https?:$/.test(u.protocol)) return '';
    return u.toString();
  } catch {
    return '';
  }
}

async function fetchText(url, { timeout = 18000, bytes = 0 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': IOS_UA, Accept: '*/*' },
      redirect: 'follow',
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`抓取失败（HTTP ${res.status}）`);
    if (!bytes) return await res.text();
    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    while (total < bytes) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(Buffer.from(value));
      total += value.length;
    }
    try {
      controller.abort();
    } catch {
      /* 主动取消 */
    }
    return Buffer.concat(chunks).subarray(0, bytes).toString('utf8');
  } finally {
    clearTimeout(timer);
  }
}

function decode(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

function pick(block, name) {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i');
  const m = re.exec(block);
  return m ? decode(m[1]) : '';
}

function pickAttr(block, name, attr) {
  const re = new RegExp(`<${name}\\b[^>]*\\b${attr}\\s*=\\s*"([^"]*)"`, 'i');
  const m = re.exec(block);
  return m ? decode(m[1]) : '';
}

function parseDuration(raw) {
  const value = String(raw || '').trim();
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const parts = value.split(':').map((n) => Number(n) || 0);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function parseDate(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  const stamp = Date.parse(value);
  if (!Number.isFinite(stamp)) return '';
  return new Date(stamp).toISOString().slice(0, 10);
}

function channelPart(xml) {
  const index = xml.search(/<item[\s>]/i);
  return index > 0 ? xml.slice(0, index) : xml;
}

function parseChannel(xml) {
  const head = channelPart(xml);
  const channel = /<channel[\s>]([\s\S]*)/i.exec(head);
  const block = channel ? channel[1] : head;
  return {
    title: pick(block, 'title'),
    author: pick(block, 'itunes:author') || pick(block, 'managingEditor') || pick(block, 'author'),
    artwork: pickAttr(block, 'itunes:image', 'href') || pick(block, 'image') || '',
    desc: pick(block, 'itunes:summary') || pick(block, 'description') || '',
  };
}

function parseEpisodes(xml, limit = 40) {
  const out = [];
  const parts = xml.split(/<item[\s>]/i).slice(1);
  for (const raw of parts) {
    const end = raw.search(/<\/item>/i);
    if (end < 0) continue; // 截断的尾部条目
    const block = raw.slice(0, end);
    const audio = pickAttr(block, 'enclosure', 'url') || pickAttr(block, 'media:content', 'url');
    if (!/^https?:\/\//i.test(audio)) continue;
    const title = pick(block, 'title') || '未命名单集';
    const duration = parseDuration(pick(block, 'itunes:duration'));
    const item = {
      id: 'ep-' + crypto.createHash('sha1').update(audio).digest('hex').slice(0, 12),
      title: title.slice(0, 160),
      date: parseDate(pick(block, 'pubDate')),
      duration,
      audio,
      artwork: pickAttr(block, 'itunes:image', 'href'),
      summary: (pick(block, 'itunes:summary') || pick(block, 'description') || '').replace(/<[^>]+>/g, '').slice(0, 300),
    };
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

async function show(feedInput) {
  const feed = normalizeHttpUrl(feedInput);
  if (!feed) throw new Error('播客订阅地址无效');
  const key = 'show:' + feed;
  const hit = cached(key);
  if (hit) return hit;
  const xml = await fetchText(feed, { bytes: 6 * 1024 * 1024 });
  const meta = parseChannel(xml);
  const episodes = parseEpisodes(xml, 40);
  if (!episodes.length) throw new Error('这个订阅里没有可播放的单集（可能是付费或空 feed）');
  const value = {
    feed,
    name: meta.title || '未命名播客',
    author: meta.author,
    artwork: meta.artwork,
    desc: meta.desc.replace(/<[^>]+>/g, '').slice(0, 400),
    episodes,
  };
  return remember(key, value);
}

async function head(feed) {
  const key = 'head:' + feed;
  const hit = cached(key);
  if (hit) return hit;
  const xml = await fetchText(feed, { bytes: 96 * 1024, timeout: 12000 });
  const meta = parseChannel(xml);
  return remember(key, {
    name: meta.title || '',
    author: meta.author,
    artwork: meta.artwork,
    desc: meta.desc.replace(/<[^>]+>/g, '').slice(0, 200),
  });
}

async function featured() {
  const hit = cached('featured');
  if (hit) return hit;
  const shows = await Promise.all(
    FEATURED.map(async (item) => {
      try {
        const meta = await head(item.feed);
        return { ...item, ...meta, name: item.name || meta.name };
      } catch {
        return { ...item, author: '', artwork: '', desc: '' };
      }
    })
  );
  return remember('featured', { shows });
}

async function search(qInput) {
  const q = String(qInput || '').trim().slice(0, 40);
  if (!q) return { shows: [], notice: '输入播客名或关键词再搜索。' };
  const key = 's:' + q;
  const hit = cached(key);
  if (hit) return hit;
  const url =
    'https://itunes.apple.com/search?term=' +
    encodeURIComponent(q) +
    '&media=podcast&country=CN&limit=24';
  const res = await fetch(url, {
    headers: { 'User-Agent': IOS_UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`搜索失败（HTTP ${res.status}）`);
  const data = await res.json();
  const seen = new Set();
  const shows = [];
  for (const item of Array.isArray(data.results) ? data.results : []) {
    const feed = normalizeHttpUrl(item.feedUrl);
    if (!feed || seen.has(feed)) continue;
    seen.add(feed);
    shows.push({
      id: 'pc-' + (item.collectionId || crypto.createHash('sha1').update(feed).digest('hex').slice(0, 10)),
      name: String(item.collectionName || '').trim() || '未命名播客',
      author: String(item.artistName || '').trim(),
      artwork: String(item.artworkUrl600 || item.artworkUrl100 || ''),
      feed,
      count: Number(item.trackCount) || 0,
      tag: String(item.primaryGenreName || ''),
    });
    if (shows.length >= 18) break;
  }
  return remember(key, { shows, notice: shows.length ? '' : '没有找到可订阅的播客，换个关键词试试。' });
}

async function channelInfo(feed) {
  const target = normalizeHttpUrl(feed);
  if (!target) throw new Error('无效的 RSS 地址');
  const key = 'ch:' + target;
  const hit = cached(key);
  if (hit) return hit;
  const xml = await fetchText(target, 96 * 1024);
  const ch = parseChannel(xml);
  if (!ch.title) throw new Error('这个地址不是播客 RSS');
  return remember(key, {
    feed: target,
    name: ch.title,
    author: ch.author,
    artwork: ch.artwork,
    desc: ch.desc,
  });
}

module.exports = { featured, search, show, normalizeHttpUrl, channelInfo, IOS_UA };
