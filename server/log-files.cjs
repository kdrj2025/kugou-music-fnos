'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { AppError } = require('./common.cjs');
const dayKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const categoryNames = { info: '正常', warn: '错误', error: '报错' };
const days = now => Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - i); return dayKey(d); });
function validateDate(date, now) {
  if (typeof date !== 'string' || !days(now).includes(date)) throw new AppError('只能查看或导出最近 7 天的日志', 400);
  return date;
}
// Read backwards in bounded chunks. A cursor is a byte boundary, not a page offset;
// newly appended records therefore do not duplicate records on the next page.
async function* records(directory, date, cursor) {
  let file;
  try { file = await fs.promises.open(path.join(directory, `${date}.jsonl`), fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW); }
  catch (e) { if (e.code === 'ENOENT') return; throw e; }
  try {
    const stat = await file.stat();
    if (!stat.isFile()) throw new AppError('日志文件不可读取', 400);
    let position = cursor == null ? stat.size : Math.min(cursor, stat.size), carry = Buffer.alloc(0), end = position;
    while (position > 0) {
      const size = Math.min(65536, position), buffer = Buffer.alloc(size);
      position -= size;
      const { bytesRead } = await file.read(buffer, 0, size, position);
      const data = Buffer.concat([buffer.subarray(0, bytesRead), carry]);
      let right = data.length;
      for (let i = data.length - 1; i >= 0; i--) {
        if (data[i] !== 10) continue;
        const start = position + i + 1;
        if (right > i + 1) yield { text: data.subarray(i + 1, right).toString('utf8'), cursor: start, end };
        end = position + i;
        right = i;
      }
      carry = data.subarray(0, right);
      // Ignore damaged/foreign giant lines instead of allocating the entire file.
      if (carry.length > 2 * 1024 * 1024) throw new AppError('日志行过大，无法读取', 422);
    }
    if (carry.length) yield { text: carry.toString('utf8'), cursor: 0, end };
  } finally { await file.close(); }
}
async function* visibleRecords(directory, date, uid, cursor) {
  for await (const item of records(directory, date, cursor)) {
    let record;
    try { record = JSON.parse(item.text); } catch { continue; }
    if (!categoryNames[record.level] || typeof record.event !== 'string' || !record.time) continue;
    if (record.actor && record.actor !== uid) continue;
    yield { record, cursor: item.cursor };
  }
}
async function page(directory, { date, category = 'all', cursor, uid, now = new Date() }) {
  validateDate(date, now);
  if (category !== 'all' && !Object.hasOwn(categoryNames, category)) throw new AppError('日志分类无效', 400);
  if (cursor !== undefined && (!/^\d+$/.test(String(cursor)) || !Number.isSafeInteger(Number(cursor)))) throw new AppError('日志分页参数无效', 400);
  const entries = []; let nextCursor = null;
  for await (const item of visibleRecords(directory, date, uid, cursor === undefined ? undefined : Number(cursor))) {
    if (category !== 'all' && item.record.level !== category) continue;
    if (entries.length === 50) { nextCursor = entries.at(-1).cursor; break; }
    entries.push(item);
  }
  return { entries: entries.map(x => ({ ...x.record, category: categoryNames[x.record.level] })), nextCursor };
}
module.exports = { dayKey, days, categoryNames, validateDate, visibleRecords, page };
