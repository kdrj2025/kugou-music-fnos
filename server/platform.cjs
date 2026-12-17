'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { AppError, within } = require('./common.cjs');
const crypto = require('node:crypto');
const APP = 'kugou-music';
function aclRows(result) {
  if (Array.isArray(result)) return result;
  if (!result || typeof result !== 'object') return [];
  for (const key of ['results', 'items', 'paths']) if (Array.isArray(result[key])) return result[key];
  if (typeof result.path === 'string') return [result];
  return [];
}
async function platformCall(method, data = {}, attempt = 1) {
  try {
    return await platformCallOnce(method, data);
  } catch (error) {
    // 网关偶发失败（重启、限流）时重试一次，避免一次抖动就让用户看到「获取不到授权」
    if (attempt >= 2) throw error;
    await new Promise((resolve) => setTimeout(resolve, 200));
    return platformCall(method, data, attempt + 1);
  }
}
function platformCallOnce(method, data = {}) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ reqId: crypto.randomUUID(), req: method, appName: APP, data });
    const request = http.request(
      {
        socketPath: '/var/run/trim_open_gateway_apiscope.socket',
        path: '/api/v1/trimapp',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.TRIM_API_TOKEN || ''}`,
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (b) => {
          raw += b;
          if (raw.length > 1024 * 1024) request.destroy(new Error('平台响应过大'));
        });
        res.on('end', () => {
          try {
            const result = JSON.parse(raw);
            if (result.code !== 0) reject(new AppError(result.msg || '飞牛目录授权失败', 403));
            else resolve(result.data);
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    request.setTimeout(15000, () => request.destroy(new Error('飞牛授权服务超时')));
    request.on('error', reject);
    request.end(body);
  });
}
class Directories {
  constructor(store, native, gateway = platformCall) {
    this.store = store;
    this.native = native;
    this.gateway = gateway;
    this.visibility = new Map();
    this.accessibleCache = { time: 0, paths: null };
    this.listCache = new Map();
    this.aclCache = new Map();
    this.listStatus = new Map();
  }
  /**
   * 目录 ACL 结果（60 秒缓存）。
   *
   * 系统下发的授权列表把读写目录和只读目录混在一起，只看列表无法区分，
   * 所以写操作额外向网关确认一次；网关不可用时返回 null，由本地 fs.access 兜底，
   * 不要因为网关抖动就拒绝用户下载。
   */
  async aclAllowed(user, real, write) {
    const key = `${user.uid}|${real}|${write ? 1 : 0}`;
    const hit = this.aclCache.get(key);
    if (hit && Date.now() - hit.time < 60e3) return hit.ok;
    try {
      const result = await this.gateway('trim.file.checkUserACL', { uid: Number(user.uid), path: real });
      const row = aclRows(result).find((x) => x.path === real);
      if (!row) return null;
      const ok = Boolean(row.readable) && (!write || row.writable !== false);
      this.aclCache.set(key, { time: Date.now(), ok });
      return ok;
    } catch {
      return null;
    }
  }
  /**
   * 系统下发的「已授权目录」。
   *
   * 官方文档：TRIM_DATA_ACCESSIBLE_PATHS（冒号分隔，仅包含读写/只读目录，V1.1.8+）。
   * 本地判断即可，不必每次都去问网关——这正是以前「老是获取不到授权」的根源：
   * 网关抖动、重启换 token、限流，都会让一次目录校验直接失败。
   */
  accessible(fresh = false) {
    if (!fresh && this.accessibleCache.paths && Date.now() - this.accessibleCache.time < 60e3) return this.accessibleCache.paths;
    const paths = new Set();
    for (const raw of [process.env.TRIM_DATA_ACCESSIBLE_PATHS, process.env.TRIM_DATA_SHARE_PATHS]) {
      for (const item of String(raw || '').split(':')) {
        if (!item) continue;
        try {
          paths.add(fs.realpathSync(item));
        } catch {
          // 目录被移走/无权限：忽略，交给上层给出明确提示
        }
      }
    }
    const list = [...paths];
    this.accessibleCache = { time: Date.now(), paths: list };
    return list;
  }
  invalidate(uid) {
    if (uid === undefined) {
      this.visibility.clear();
      this.listCache.clear();
      this.aclCache.clear();
      this.listStatus.clear();
      this.accessibleCache = { time: 0, paths: null };
      return;
    }
    const key = String(uid);
    this.visibility.delete(key);
    this.listCache.delete(key);
    this.listStatus.delete(key);
    for (const cacheKey of this.aclCache.keys()) if (cacheKey.startsWith(key + '|')) this.aclCache.delete(cacheKey);
  }
  own(user) {
    return path.resolve(this.store.musicRoot, require('./common.cjs').keyFor(user.uid));
  }
  prepareOwn(user) {
    const own = this.own(user);
    fs.mkdirSync(own, { recursive: true, mode: 0o700 });
    const root = fs.realpathSync(this.store.musicRoot),
      real = fs.realpathSync(own);
    if (root === real || !within(root, real)) throw new AppError('应用音乐目录异常，请检查目录链接', 403);
    return real;
  }
  async list(user, options = {}) {
    const own = this.prepareOwn(user);
    if (!this.native) {
      const base = process.env.DOWNLOAD_ROOT || own;
      fs.mkdirSync(base, { recursive: true });
      return [{ path: fs.realpathSync(base), name: '本地音乐目录' }, ...(base === own ? [] : [{ path: fs.realpathSync(own), name: '应用音乐目录' }])];
    }
    // 目录列表加 60s 缓存：authorize() 每次都会调用 list()，不能每个任务都打一次网关
    if (options.fresh) this.invalidate(user.uid);
    const cacheKey = String(user.uid);
    const cached = this.listCache.get(cacheKey);
    if (cached && Date.now() - cached.time < 60e3) return cached.rows;
    const local = this.accessible().map((p) => ({ path: p, name: p }));
    let remote = [];
    try {
      const data = await this.gateway('trim.file.getUserAccessibleFolders', { uid: Number(user.uid) });
      const rows = Array.isArray(data) ? data : data?.paths || data?.folders || [];
      remote = rows.map((x) => (typeof x === 'string' ? { path: x, name: x } : { path: x.path, name: x.name || x.path })).filter((x) => x.path);
      this.listStatus.set(cacheKey, { gatewayAvailable: true, source: 'gateway' });
    } catch {
      // 网关不可用时退回系统下发的授权列表，不让整页操作失败
      this.listStatus.set(cacheKey, { gatewayAvailable: false, source: 'environment' });
    }
    const merged = new Map();
    for (const item of [...local, ...remote]) if (item.path) merged.set(item.path, item);
    // Some fnOS versions omit the currently selected directory from the folder
    // picker response even while its ACL is valid. Verify that exact directory
    // and keep it available instead of silently hiding its saved songs.
    try {
      const configured = fs.realpathSync(user.settings.directory);
      const covered = [...merged.keys()].some((root) => {
        try {
          return within(fs.realpathSync(root), configured);
        } catch {
          return false;
        }
      });
      if (!covered && await this.aclAllowed(user, configured, false) === true)
        merged.set(configured, { path: configured, name: '当前音乐目录' });
    } catch {}
    const rows = [{ path: fs.realpathSync(own), name: '应用音乐目录' }, ...merged.values()];
    this.listCache.set(cacheKey, { time: Date.now(), rows });
    return rows;
  }
  async authorize(user, directory, write = false) {
    // 必须是绝对路径：相对路径会按服务进程 cwd 解析，可能命中非预期目录
    if (typeof directory !== 'string' || !path.isAbsolute(directory)) throw new AppError('请填写音乐存储目录的完整路径');
    const own = this.prepareOwn(user);
    let real;
    try {
      real = fs.realpathSync(directory);
    } catch {
      throw new AppError('目录不存在，请检查路径是否填写正确');
    }
    if (within(fs.realpathSync(own), real)) return real;
    const roots = await this.list(user);
    const listed = roots.some((x) => {
        try {
          return within(fs.realpathSync(x.path), real);
        } catch {
          return false;
        }
      });
    if (!listed) {
      const allowed = this.native ? await this.aclAllowed(user, real, write) : false;
      if (allowed !== true) {
        if (allowed === false) throw new AppError('当前飞牛用户无权访问此目录，请重新授权', 403, 'DIRECTORY_AUTH_REQUIRED');
        throw new AppError('暂时无法核验飞牛目录授权，请刷新授权目录后重试', 503, 'DIRECTORY_AUTH_UNAVAILABLE');
      }
    }
    // 授权列表里读写/只读是混在一起的：写操作再向网关确认一次 ACL（60s 缓存），
    // 网关不可用时降级为本地文件系统权限判断，避免一次抖动就让下载全部失败。
    if (this.native) {
      const allowed = await this.aclAllowed(user, real, write);
      if (allowed === false) throw new AppError('当前飞牛用户无权读写此目录', 403, 'DIRECTORY_PERMISSION_DENIED');
    }
    fs.accessSync(real, write ? fs.constants.R_OK | fs.constants.W_OK : fs.constants.R_OK);
    return real;
  }
  async visible(user, entries, fresh = false, strict = false) {
    if (!this.native) return entries.filter((x) => fs.existsSync(x.file));
    const cacheKey = String(user.uid);
    const signature = entries.map((x) => String(x.id || '') + ':' + String(x.file || '')).join('\0');
    const cached = this.visibility.get(cacheKey);
    if (!fresh && !strict && cached && cached.signature === signature && Date.now() - cached.time < 5000) return cached.rows;
    const own = this.prepareOwn(user),
      rows = [],
      external = [];
    let roots = [];
    try {
      roots = (await this.list(user))
        .map((x) => {
          try {
            return fs.realpathSync(x.path);
          } catch {
            return '';
          }
        })
        .filter(Boolean);
    } catch (error) {
      if (strict) throw new AppError('无法核验曲库目录权限，请稍后重试', 503, 'EXPORT_AUTH_UNAVAILABLE');
    }
    let missing = 0;
    for (const entry of entries) {
      try {
        const real = fs.realpathSync(entry.file);
        if (within(own, real)) rows.push(entry);
        else external.push({ entry, real });
      } catch {
        missing += 1;
      }
    }
    // A folder listing can be incomplete. Trust a listed root locally, and ask
    // the official per-user ACL API about existing files outside those roots.
    const insideRoots = (real) => roots.some((root) => within(root, real));
    const pending = [];
    for (const item of external) {
      if (!strict && insideRoots(item.real)) rows.push(item.entry);
      else pending.push(item);
    }
    let denied = 0,
      aclUnavailable = false;
    if (pending.length) {
      for (let i = 0; i < pending.length; i += 100) {
        const batch = pending.slice(i, i + 100);
        try {
          const result = await this.gateway('trim.file.checkUserACL', { uid: Number(user.uid), path: batch.map((x) => x.real) });
          const allowed = new Set(aclRows(result).filter((x) => x.readable).map((x) => x.path));
          denied += batch.filter((x) => !allowed.has(x.real)).length;
          rows.push(...batch.filter((x) => allowed.has(x.real)).map((x) => x.entry));
        } catch (error) {
          aclUnavailable = true;
          // 导出（strict）必须失败得明确，不能给一份残缺清单；
          // 普通浏览则保留条目——它们此前已授权并入库，一次网关抖动不该让曲库显示成空。
          if (strict) throw new AppError('无法核验全部歌曲权限，导出已停止，请稍后重试', 503, 'EXPORT_AUTH_UNAVAILABLE');
          rows.push(...batch.map((x) => x.entry));
        }
      }
    }
    this.visibility.set(cacheKey, { signature, time: Date.now(), rows, missing, denied, aclUnavailable });
    return rows;
  }
  async diagnose(user, entries, visibleRows) {
    if (!this.native) return { state: 'ready', savedRecords: entries.length, visibleRecords: visibleRows.length };
    const cached = this.visibility.get(String(user.uid));
    const missing = cached?.missing || 0;
    const denied = cached?.denied || 0;
    const listingAvailable = this.listStatus.get(String(user.uid))?.gatewayAvailable !== false;
    const gatewayAvailable = !cached?.aclUnavailable;
    let state = 'ready',
      message = '';
    if (cached?.aclUnavailable || (visibleRows.length < entries.length && !listingAvailable)) {
      state = 'check-unavailable';
      message = '飞牛目录授权服务暂不可用。曲库记录已保留，请检查授权后点击“刷新曲库”；文件读取仍会按权限校验。';
    } else if (visibleRows.length < entries.length) {
      if (denied) {
        state = 'authorization-required';
        message = '飞牛授权未包含部分已保存歌曲所在目录。请重新授权对应目录，再刷新曲库；歌曲记录和文件均未删除。';
      } else if (missing) {
        state = 'files-missing';
        message = '部分已保存歌曲的文件在磁盘上找不到；曲库记录仍保留，其他歌曲不受影响。';
      } else {
        state = 'partial';
        message = '部分歌曲暂时无法显示，请刷新曲库并检查音乐目录授权。';
      }
    }
    return {
      state,
      message,
      savedRecords: entries.length,
      visibleRecords: visibleRows.length,
      missingRecords: missing,
      unauthorizedRecords: denied,
      gatewayAvailable,
    };
  }
}
module.exports = { Directories, platformCall, aclRows };
