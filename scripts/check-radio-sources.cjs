#!/usr/bin/env node
'use strict';

// 检测电台库里每个源是否还能出声，输出报告；加 --prune 会把确定失效的源从清单里删掉。
// 用法：
//   node scripts/check-radio-sources.cjs            # 只检测，打印报告
//   node scripts/check-radio-sources.cjs --prune    # 检测并剔除确定失效的源
//   node scripts/check-radio-sources.cjs --group 海外 # 只测某个分组
//
// 判定口径（尽量区分「源真的没了」和「只是这台机器连不上」）：
//   ok     直链拿到音频，或 HLS 主列表→子列表→分片整条链路都通
//   dead   DNS 解析失败、连接被拒、404/410、证书错误、返回的是网页报错、5xx
//   geo    403 或超时：多半是地域限制/网络不通，换条网络可能就能播，不轻易删
//   retry  两次都没测出结果

const fs = require('node:fs');
const path = require('node:path');

const CATALOG = path.join(__dirname, '..', 'server', 'radio-catalog.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const TIMEOUT = 10000;

const args = process.argv.slice(2);
const PRUNE = args.includes('--prune');
const GROUP = (() => {
  const i = args.indexOf('--group');
  return i >= 0 ? args[i + 1] : '';
})();

function fetchBytes(url, timeout = TIMEOUT) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeout);
  return fetch(url, {
    headers: {
      'User-Agent': UA,
      Accept: '*/*',
      'Icy-MetaData': '1',
    },
    redirect: 'follow',
    signal: ac.signal,
  }).finally(() => clearTimeout(timer));
}

function looksLikePlaylist(text) {
  return /^\s*(#EXTM3U|\uFEFF#EXTM3U)/.test(text);
}

function looksLikeAudio(buf, contentType) {
  const ct = String(contentType || '').toLowerCase();
  if (/^audio\//.test(ct) || ct.includes('video/mp2t') || ct.includes('octet-stream')) {
    if (/^audio\/|mp2t/.test(ct)) return true;
  }
  if (!buf || buf.length < 4) return false;
  const b0 = buf[0];
  const b1 = buf[1];
  // MP3 帧同步 / ADTS / OggS / fLaC / ID3 / AMR / WebM
  if (b0 === 0x49 && b1 === 0x44 && buf[2] === 0x33) return true; // "ID3"
  if (b0 === 0xff && (b1 === 0xfb || b1 === 0xf3 || b1 === 0xf2)) return true; // MP3
  if (b0 === 0xff && (b1 === 0xf1 || b1 === 0xf9)) return true; // ADTS AAC
  if (buf.subarray(0, 4).toString('latin1') === 'OggS') return true;
  if (buf.subarray(0, 4).toString('latin1') === 'fLaC') return true;
  if (buf.subarray(0, 7).toString('latin1') === '#!AMR\n') return true;
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return true; // EBML/WebM
  return false;
}

function firstMediaLine(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('#'));
}

// 直播流常常忽略 Range 头、一直往下推数据，所以只读开头几 KB 就断开：
// 低码率流(32kbps)读满 64KB 要十几秒，读 8KB 就够判断是播放列表还是音频帧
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
    /* 有些服务端会直接断开，忽略 */
  }
  return Buffer.concat(chunks).subarray(0, max);
}

async function probe(url, depth = 0) {
  let res;
  try {
    res = await fetchBytes(url);
  } catch (error) {
    const name = error?.name || '';
    if (name === 'AbortError') return { state: 'geo', detail: 'timeout' };
    if (name === 'TypeError') return { state: 'dead', detail: 'dns-or-refused' };
    return { state: 'retry', detail: name };
  }

  if (res.status === 403 || res.status === 451) return { state: 'geo', detail: 'HTTP ' + res.status };
  if (res.status === 404 || res.status === 410) return { state: 'dead', detail: 'HTTP ' + res.status };
  if (res.status >= 500) return { state: 'retry', detail: 'HTTP ' + res.status };
  if (!res.ok && res.status !== 206) return { state: 'retry', detail: 'HTTP ' + res.status };

  const ct = res.headers.get('content-type') || '';
  const buf = await readHead(res);
  const text = buf.subarray(0, 4096).toString('utf8');

  if (looksLikePlaylist(text) || /mpegurl/i.test(ct)) {
    if (depth >= 3) return { state: 'dead', detail: 'playlist-loop' };
    const line = firstMediaLine(text);
    if (!line) return { state: 'dead', detail: 'empty-playlist' };
    let next;
    try {
      next = new URL(line, res.url || url).toString();
    } catch {
      return { state: 'dead', detail: 'bad-playlist-uri' };
    }
    return probe(next, depth + 1);
  }

  if (looksLikeAudio(buf, ct)) return { state: 'ok', detail: ct.split(';')[0] };
  if (/text\/html|application\/json|text\//i.test(ct)) return { state: 'dead', detail: 'not-a-stream(' + ct.split(';')[0] + ')' };
  return { state: 'ok', detail: ct.split(';')[0] || 'unknown' };
}

async function probeWithRetry(url) {
  const run = async () => {
    let last = await probe(url);
    for (let attempt = 2; attempt <= 3 && (last.state === 'retry' || last.state === 'geo'); attempt++) {
      await new Promise((r) => setTimeout(r, 700));
      last = await probe(url);
    }
    // 连试三次仍是超时/403/5xx：多半是地域限制或临时故障，不判死
    if (last.state === 'geo' || last.state === 'retry') return { state: 'geo', detail: last.detail };
    return last;
  };
  // 兜底：任何一步卡住都不让整个检测停下来
  return Promise.race([
    run(),
    new Promise((resolve) => setTimeout(() => resolve({ state: 'geo', detail: 'hard-timeout' }), 40000)),
  ]);
}

(async () => {
  const catalog = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
  const targets = GROUP ? catalog.filter((s) => s.group === GROUP) : catalog;
  const results = [];
  let index = 0;

  const worker = async () => {
    while (index < targets.length) {
      const station = targets[index++];
      const verdict = await probeWithRetry(station.url);
      results.push({ ...station, ...verdict });
      process.stderr.write(`\r${results.length}/${targets.length}   `);
    }
  };
  await Promise.all(Array.from({ length: 12 }, worker));
  process.stderr.write('\n');

  const tally = { ok: 0, dead: 0, geo: 0, retry: 0 };
  for (const r of results) tally[r.state] = (tally[r.state] || 0) + 1;

  const byGroup = {};
  for (const r of results) {
    byGroup[r.group] = byGroup[r.group] || { ok: 0, dead: 0, geo: 0 };
    byGroup[r.group][r.state] = (byGroup[r.group][r.state] || 0) + 1;
  }

  console.log('\n== 汇总 ==');
  console.log(`检测 ${results.length} 个源：可播 ${tally.ok}，确定失效 ${tally.dead}，疑似受限/超时 ${tally.geo}`);
  console.log('分组明细:', JSON.stringify(byGroup, null, 1));

  const dead = results.filter((r) => r.state === 'dead');
  if (dead.length) {
    console.log('\n== 确定失效（将剔除）==');
    for (const r of dead) console.log(`  [${r.group}] ${r.name}  ${r.url}  (${r.detail})`);
  }

  const geo = results.filter((r) => r.state === 'geo');
  if (geo.length) {
    console.log('\n== 疑似受限/超时（保留，换网络可能可播）==');
    for (const r of geo) console.log(`  [${r.group}] ${r.name}  (${r.detail})`);
  }

  fs.writeFileSync('/tmp/radio-probe.json', JSON.stringify(results, null, 1));
  console.log('\n明细已写入 /tmp/radio-probe.json');

  if (PRUNE) {
    const deadUrls = new Set(dead.map((r) => r.url));
    const kept = catalog.filter((s) => !deadUrls.has(s.url));
    fs.writeFileSync(CATALOG, JSON.stringify(kept, null, 1));
    console.log(`\n已剔除 ${catalog.length - kept.length} 条，电台库剩余 ${kept.length} 条`);
  }
})();
