'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { AppError, within } = require('./common.cjs');

function resolveLibraryRecord(user, id) {
  const records = user.library || [];
  const aliases = user.libraryAliases || {};
  const seen = new Set();
  let current = String(id || '');
  while (aliases[current] && !seen.has(current)) {
    seen.add(current);
    current = aliases[current];
  }
  return records.find((item) => item.id === current) || null;
}

function realLibraryPath(file) {
  try {
    const real = fs.realpathSync(file);
    return fs.statSync(real).isFile() ? real : '';
  } catch {
    return '';
  }
}

/**
 * 同一实际音频文件可能同时被扫描器和下载器登记。只合并本次已核验可见
 * 且仍然存在的文件记录，不删除或改写任何音乐文件。
 */
function mergeLibraryByPath(user, visibleEntries = user.library || []) {
  const current = new Map((user.library || []).filter((item) => item?.id).map((item) => [item.id, item]));
  const visibleIds = new Set((visibleEntries || []).map((item) => item?.id).filter(Boolean));
  const groups = new Map();
  for (const id of visibleIds) {
    const item = current.get(id);
    if (!item || typeof item.file !== 'string') continue;
    try {
      const real = realLibraryPath(item.file);
      if (!real) continue;
      if (!groups.has(real)) groups.set(real, []);
      groups.get(real).push(item);
    } catch {
      // Missing or inaccessible records are not candidates for consolidation.
    }
  }
  const score = (item) =>
    Number(item.verified === true) * 100 +
    Number(item.platform !== 'local') * 40 +
    Number(typeof item.hash === 'string' && /^[a-f0-9]{32}$/i.test(item.hash)) * 20 +
    Number(Boolean(item.quality || item.format)) * 5 +
    Number(item.copy !== true) * 2 +
    Math.min(1, Math.max(0, Number(item.added) || 0) / 1e15);
  const aliases = { ...(user.libraryAliases || {}) };
  const removed = new Set();
  for (const items of groups.values()) {
    if (items.length < 2) continue;
    items.sort((a, b) => score(b) - score(a));
    const keep = items[0];
    for (const duplicate of items.slice(1)) {
      // A verified download carries a better platform/hash/quality record than
      // a scanner import. Fill gaps only so an existing authoritative value
      // is never replaced by older embedded file tags.
      for (const [key, value] of Object.entries(duplicate)) {
        if (['id', 'file', 'added'].includes(key)) continue;
        if ((keep[key] === undefined || keep[key] === null || keep[key] === '') && value !== undefined && value !== null && value !== '')
          keep[key] = value;
      }
      aliases[duplicate.id] = keep.id;
      removed.add(duplicate.id);
    }
  }
  if (!removed.size) return { merged: 0 };

  user.library = user.library.filter((item) => !removed.has(item.id));
  // Older browser tabs and queued downloads can still refer to an ID that was
  // consolidated. Preserve those references while exposing a single row.
  for (const [oldId, targetId] of Object.entries(aliases)) {
    const target = resolveLibraryRecord({ library: user.library, libraryAliases: aliases }, targetId);
    if (target && oldId !== target.id) aliases[oldId] = target.id;
    else delete aliases[oldId];
  }
  user.libraryAliases = aliases;
  for (const job of user.queue || []) {
    const target = resolveLibraryRecord(user, job.fileId);
    if (target) job.fileId = target.id;
  }
  return { merged: removed.size };
}

async function restoreLibraryMetadata(user, items, directories) {
  let changed = 0;
  const folders = new Map();
  for (const item of items) {
    if (item.hash && item.duration) continue;
    const folder = path.dirname(item.file);
    if (!folders.has(folder)) folders.set(folder, new Map());
    folders.get(folder).set(path.basename(item.file).normalize('NFC'), item);
  }
  for (const [folder, records] of folders) {
    for (const name of ['下载结果.json', '歌曲清单.json']) {
      try {
        const file = await directories.authorize(user, path.join(folder, name));
        if (fs.statSync(file).size > 8 * 1024 ** 2) continue;
        const content = JSON.parse(fs.readFileSync(file, 'utf8'));
        const rows = Array.isArray(content) ? content : content.results;
        if (!Array.isArray(rows)) continue;
        for (const row of rows) {
          if (!row || typeof row !== 'object' || row.success === false || typeof row.hash !== 'string' || !/^[a-f0-9]{32}$/i.test(row.hash || '')) continue;
          // Sidecar paths are metadata only: match the basename of a record
          // already authorized by fnOS, never open a path supplied by a row.
          const basename = typeof row.file === 'string' ? path.basename(row.file) : row.filename;
          const item = typeof basename === 'string' ? records.get(basename.normalize('NFC')) : null;
          if (!item || item.hash && item.duration) continue;
          item.hash ||= row.hash.toUpperCase();
          const duration = Number(row.duration);
          if (!item.duration && Number.isFinite(duration) && duration > 0) {
            item.duration = name === '歌曲清单.json' && row.name && !row.title ? duration / 1000 : duration;
          }
          if (typeof row.title === 'string' && row.title) item.title = row.title.slice(0, 500);
          if (typeof row.artist === 'string' && row.artist) item.artist = row.artist.slice(0, 500);
          if (typeof row.name === 'string' && (!row.title || !row.artist)) {
            const named = row.name.replace(/\.(mp3|flac|ogg|wav|m4a|dsf|dff)$/i, '');
            const separator = named.indexOf(' - ');
            if (separator > 0) {
              item.artist = named.slice(0, separator).slice(0, 500);
              item.title = named.slice(separator + 3, separator + 503);
            }
          }
          changed++;
        }
      } catch {}
    }
  }
  return changed;
}
const SIDECAR_EXT = ['.lrc', '.krc', '.jpg', '.jpeg', '.png', '.webp'];
// 下载时歌词与封面写成与音频同名的伴生文件（song.mp3 → song.lrc / song.jpg），
// 删歌时如果只删音频，这两类文件会留在 NAS 上变成孤儿文件。
const stemKey = (file) => String(file).replace(/\.[^.]+$/, '').normalize('NFC');
function removeSidecars(file) {
  const stem = String(file).replace(/\.[^.]+$/, '');
  let removed = 0;
  for (const ext of SIDECAR_EXT) {
    const sidecar = stem + ext;
    try {
      const stat = fs.lstatSync(sidecar);
      // 只删普通文件；符号链接与目录一律跳过，避免越权删除
      if (!stat.isFile() || stat.isSymbolicLink()) continue;
      fs.unlinkSync(sidecar);
      removed++;
    } catch {}
  }
  return removed;
}
async function deleteLibraryTracks(user, ids, confirmed, directories, store) {
  if (confirmed !== true) throw new AppError('请先确认删除歌曲');
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || ids.some((id) => typeof id !== 'string')) throw new AppError('请选择 1 至 500 首歌曲');
  const unique = [...new Set(ids)];
  const items = unique.map((id) => {
    const item = resolveLibraryRecord(user, id);
    if (!item) throw new AppError('歌曲记录不存在，请刷新曲库', 404);
    return item;
  });
  const files = new Map();
  // Validate the entire selection before deleting any file.
  for (const item of items) {
    const file = await directories.authorize(user, item.file, true);
    await directories.authorize(user, path.dirname(file), true);
    const stat = fs.lstatSync(item.file);
    if (!stat.isFile() || stat.isSymbolicLink() || fs.realpathSync(item.file) !== file) throw new AppError('歌曲文件已发生变化，请重新扫描曲库', 409);
    files.set(file, { item, stat });
  }
  const recordFiles = new Map(user.library.map((x) => {
    try { return [x.id, fs.realpathSync(x.file)]; } catch { return [x.id, x.file]; }
  }));
  // 同目录下可能有同名的另一份音频（如 song.mp3 与 song.flac），它的歌词/封面不能被连带删掉
  const deleting = new Set(files.keys());
  const keptStems = new Set(
    user.library.filter((x) => !deleting.has(recordFiles.get(x.id))).map((x) => stemKey(recordFiles.get(x.id) || x.file))
  );
  const removed = new Set(), failed = [];
  let sidecars = 0;
  for (const [file, { item, stat }] of files) {
    try {
      const current = fs.lstatSync(file);
      if (!current.isFile() || current.dev !== stat.dev || current.ino !== stat.ino) throw new Error('歌曲文件已发生变化');
      fs.unlinkSync(file);
      removed.add(file);
      // 音频删成功后再清理伴生文件，失败也不影响歌曲本身的删除结果
      if (!keptStems.has(stemKey(file))) sidecars += removeSidecars(file);
    } catch (e) {
      failed.push({ id: item.id, message: e.message });
    }
  }
  const deletedIds = user.library.filter((x) => removed.has(recordFiles.get(x.id))).map((x) => x.id);
  user.library = user.library.filter((x) => !removed.has(recordFiles.get(x.id)));
  directories.visibility.delete(user.uid);
  store.save(user);
  return { deletedIds, deleted: removed.size, sidecars, failed };
}
module.exports = { deleteLibraryTracks, restoreLibraryMetadata };

/**
 * 找出「同一首歌同一音质存了多份」的记录，返回清理计划。
 *
 * 只处理 hash 相同的在线曲目：本地扫描导入的文件 hash 为空，无法判断是否同曲，一律不碰。
 * 跨用户安全：同一目录可能被多个飞牛用户共享，删除前要排除其他用户曲库仍在引用的文件。
 */
function duplicatePlan(user, others = []) {
  const root = user.settings?.directory;
  // 只处理授权目录内的文件：曲库记录是持久化数据，不能拿它当删除依据
  const inside = (file) => {
    if (!root || typeof file !== 'string') return false;
    try {
      return within(root, file);
    } catch {
      return false;
    }
  };
  // 路径一律用 realpath 规范化后再比较：macOS 上 /var 会解析成 /private/var，
  // 两边写法不一致会让「其他用户正在引用」的判断失效，进而误删共享文件。
  const realOf = (file) => {
    try {
      return fs.realpathSync(file);
    } catch {
      return file;
    }
  };
  const used = new Set();
  for (const other of others) {
    if (other.uid === user.uid) continue;
    for (const item of other.library || []) {
      if (!item.file) continue;
      used.add(realOf(item.file));
    }
  }
  const groups = new Map();
  for (const item of user.library) {
    if (!item.hash || !/^[a-f0-9]{32}$/i.test(item.hash)) continue;
    const key = [item.hash.toUpperCase(), item.quality || item.format || '', item.platform || '', item.directory || ''].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const removable = [];
  for (const items of groups.values()) {
    if (items.length < 2) continue;
    // 保留：非 copy 条目优先，其次体积最大的（通常是带完整标签的那份）
    const scored = items
      .map((item) => {
        // 「文件是否真的还在」只能用 stat 判断：记录里的 bytes 是下载当时的大小，
        // 文件被删后它仍然存在，用它会把这个条目当成有效文件，进而被选成 keep，
        // 结果把真正存在的文件当重复删掉（0.1.70 之前就因此删丢了整库）。
        let bytes = 0;
        let exists = false;
        try {
          const stat = fs.statSync(item.file);
          bytes = stat.size;
          exists = stat.isFile() && stat.size > 0;
        } catch {
          exists = false;
        }
        return { item, bytes, exists };
      })
      .sort((a, b) => Number(a.item.copy === true) - Number(b.item.copy === true) || b.bytes - a.bytes);
    const keep = scored[0];
    // 连一份有效文件都没有：整组不动，避免“删掉仅存副本、只留一条死记录”
    if (!keep.exists) continue;
    for (const row of scored.slice(1)) {
      if (!row.exists) {
        // 记录还在但文件已经没了：只清理记录
        removable.push({ id: row.item.id, file: row.item.file, bytes: 0, missing: true });
        continue;
      }
      const real = realOf(row.item.file);
      if (used.has(real) || used.has(row.item.file) || !inside(row.item.file)) continue;
      removable.push({ id: row.item.id, file: row.item.file, bytes: row.bytes, missing: false });
    }
  }
  // 孤儿副本：文件名形如「歌手 - 歌名 [HASH-音质]-8位作业号.flac」，且同名主文件仍在。
  // 这类文件往往是旧版本留下的，曲库里已经没有记录，不去扫就永远清不掉。
  const folders = new Set();
  for (const item of user.library) {
    if (!item.file || !inside(item.file)) continue;
    folders.add(path.dirname(item.file));
  }
  // 歌单子目录：一级目录也扫，覆盖「曲库里暂时没有记录」的历史目录
  if (root) {
    try {
      for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
        const dir = path.join(root, entry.name);
        if (inside(dir)) folders.add(dir);
      }
    } catch {
      // 目录不可读就跳过
    }
  }
  // 兼容两代副本命名：<主名>-8位作业号.ext 与 <主名>-dup-8位作业号.ext
  const orphanPattern = /^(.*\[[0-9a-f]{8}-[^\]]+\])(?:-dup)?-([0-9a-f]{8})\.([a-z0-9]+)$/i;
  for (const folder of folders) {
    let names;
    try {
      names = fs.readdirSync(folder);
    } catch {
      continue;
    }
    const present = new Set(names);
    for (const name of names) {
      const m = orphanPattern.exec(name);
      if (!m) continue;
      const base = `${m[1]}.${m[3]}`;
      if (!present.has(base)) continue;
      const full = path.join(folder, name);
      if (used.has(realOf(full)) || used.has(full) || !inside(full)) continue;
      let bytes = 0;
      try {
        bytes = fs.statSync(full).size;
      } catch {
        continue;
      }
      removable.push({ id: '', file: full, bytes, missing: false, orphan: true });
    }
  }
  const bytes = removable.reduce((sum, row) => sum + row.bytes, 0);
  return { groups: groups.size, removable, bytes, count: removable.length };
}

function cleanDuplicates(user, directories, others = [], store) {
  const plan = duplicatePlan(user, others);
  // 同一路径可能既在曲库分组里、又被孤儿扫描命中：去重，避免第二次 unlink 报 ENOENT
  const seen = new Set();
  const removable = plan.removable.filter((row) => {
    if (seen.has(row.file)) return false;
    seen.add(row.file);
    return true;
  });
  if (!removable.length) return { removed: 0, bytes: 0, failed: [], cleaned: 0 };
  const ids = new Set(removable.filter((row) => row.id).map((row) => row.id));
  const removed = new Set(),
    removedIds = [],
    failed = [];
  let bytes = 0;
  for (const row of removable) {
    if (!row.missing) {
      try {
        const stat = fs.statSync(row.file);
        if (!stat.isFile()) throw new Error('不是普通文件');
        // 计划到执行之间文件可能被替换：大小不一致就跳过，避免误删别的文件
        if (row.bytes && stat.size !== row.bytes) throw new Error('文件已变化，跳过');
        fs.unlinkSync(row.file);
        removed.add(row.id);
        bytes += row.bytes;
        removeSidecars(row.file);
      } catch (e) {
        failed.push({ id: row.id, message: e.message });
        continue;
      }
    }
    removedIds.push(row.id);
  }
  // 记录一定要清掉：文件已经删了（或本来就不存在）却留着记录，会让曲库继续显示失效条目
  user.library = user.library.filter((item) => !ids.has(item.id));
  directories.visibility?.delete(user.uid);
  store?.save(user);
  return { removed: removed.size, bytes, failed, cleaned: removedIds.length };
}
module.exports = { deleteLibraryTracks, restoreLibraryMetadata, duplicatePlan, cleanDuplicates, mergeLibraryByPath, resolveLibraryRecord };
