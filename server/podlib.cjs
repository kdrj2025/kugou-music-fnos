'use strict';

// 我的播客：订阅列表（按用户持久化到 TRIM_PKGVAR/podcast-library.json）。
// 首次使用自动订阅 4 个内置精选，可自行添加（搜索 iTunes 或粘贴 RSS）与删除。

const fs = require('node:fs');
const path = require('node:path');
const podcast = require('./podcast.cjs');

const DEFAULT_FEEDS = [
  'https://feeds.storyfm.cn/storyfm.xml',
  'https://s1.proxy.wavpub.com/weknownothing.xml',
  'https://feeds.fireside.fm/shengdongjixi/rss',
  'http://www.ximalaya.com/album/5574153.xml',
];

function dataFile() {
  const dir = process.env.TRIM_PKGVAR || path.join(process.cwd(), '.data');
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    /* ignore */
  }
  return path.join(dir, 'podcast-library.json');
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

function view(item) {
  return {
    feed: item.feed,
    name: item.name || item.feed,
    author: item.author || '',
    tag: item.tag || '',
    artwork: item.artwork || '',
    desc: item.desc || '',
    addedAt: item.addedAt || 0,
  };
}

async function seed() {
  const results = await Promise.all(
    DEFAULT_FEEDS.map(async (feed) => {
      try {
        const info = await podcast.channelInfo(feed);
        return { feed, name: info.name, author: info.author, artwork: info.artwork, desc: info.desc, addedAt: Date.now() };
      } catch {
        return { feed, name: feed, addedAt: Date.now() };
      }
    })
  );
  return results;
}

async function list(userId) {
  const all = readAll();
  const key = String(userId);
  if (!Array.isArray(all[key])) {
    all[key] = await seed();
    writeAll(all);
  }
  return all[key].map(view);
}

async function add(userId, input) {
  const feed = podcast.normalizeHttpUrl(input?.feed || '');
  if (!feed) throw new Error('请输入有效的 RSS 地址');
  const all = readAll();
  const key = String(userId);
  if (!Array.isArray(all[key])) all[key] = await seed();
  if (all[key].some((s) => s.feed === feed)) throw new Error('这个播客已经在你的列表里了');
  let info;
  try {
    info = await podcast.channelInfo(feed);
  } catch (error) {
    throw new Error(`无法读取该 RSS：${error.message || '地址不可用'}`);
  }
  all[key].unshift({
    feed,
    name: info.name || input?.name || feed,
    author: info.author || '',
    artwork: info.artwork || '',
    desc: info.desc || '',
    tag: String(input?.tag || ''),
    addedAt: Date.now(),
  });
  writeAll(all);
  return all[key].map(view);
}

async function remove(userId, feed) {
  const target = podcast.normalizeHttpUrl(feed || '');
  const all = readAll();
  const key = String(userId);
  if (!Array.isArray(all[key])) all[key] = await seed();
  all[key] = all[key].filter((s) => s.feed !== target);
  writeAll(all);
  return all[key].map(view);
}

module.exports = { list, add, remove };
