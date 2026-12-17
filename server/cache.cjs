'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { actor } = require('./logger.cjs');
const { AppError, keyFor } = require('./common.cjs');
const { resolveLibraryRecord } = require('./library.cjs');
const { libraryFinder } = require('./library-match.cjs');
const { ffmpeg } = require('./media.cjs');
class Cache {
  constructor(store, media, directories, logger) {
    this.logger = logger;
    this.store = store;
    this.media = media;
    this.directories = directories;
    this.pending = new Map();
    this.leases = new Map();
    this.timer = setInterval(() => {
      for (const user of store.users.values()) this.clean(user).catch(error => this.logger?.error('cache.clean.failed', { actor: actor(user.uid), error }));
    }, 60000);
    this.timer.unref();
  }
  root(user) {
    const dir = this.store.file(user, 'cache');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    return dir;
  }
  entries(user) {
    const dir = this.root(user);
    return fs
      .readdirSync(dir)
      .filter((n) => /^[a-f0-9]{32}\.mp3$/.test(n))
      .map((n) => {
        const file = path.join(dir, n),
          stat = fs.statSync(file);
        return { file, bytes: stat.size, atime: stat.mtimeMs };
      });
  }
  stats(user) {
    const entries = this.entries(user);
    return { bytes: entries.reduce((s, x) => s + x.bytes, 0), files: entries.length };
  }
  lease(file) {
    this.leases.set(file, Date.now() + 120000);
  }
  async clean(user, all = false) {
    if (!all && !user.settings.cacheAutoClean) return { ...this.stats(user), removed: 0 };
    const entries = this.entries(user).sort((a, b) => a.atime - b.atime);
    let bytes = entries.reduce((s, x) => s + x.bytes, 0),
      removed = 0;
    const max = user.settings.cacheMaxMB * 1024 ** 2,
      cutoff = Date.now() - user.settings.cacheMaxAge * 86400e3;
    for (const entry of entries) {
      if ((this.leases.get(entry.file) || 0) > Date.now()) continue;
      if (all || bytes > max || entry.atime < cutoff) {
        fs.rmSync(entry.file, { force: true });
        bytes -= entry.bytes;
        removed += entry.bytes;
      }
    }
    if (removed) this.logger?.info('cache.cleaned', { actor: actor(user.uid), removedBytes: removed, manual: all });
    return { ...this.stats(user), removed };
  }
  localTrack(user, track) {
    const exists = (item) => fs.existsSync(item.file);
    if (track.localFileId) {
      const item = resolveLibraryRecord(user, track.localFileId);
      return item && exists(item) ? item : null;
    }
    return libraryFinder(user.library)(track, exists);
  }
  async audio(user, track, platform) {
    const saved = this.localTrack(user, track);
    if (saved) await this.directories.authorize(user, saved.file);
    if (saved && ['mp3', 'ogg', 'm4a', 'flac', 'wav'].includes(saved.format)) {
      const root = await this.directories.authorize(user, path.dirname(saved.file));
      require('./common.cjs').realWithin(root, saved.file);
      this.lease(saved.file);
      return { file: saved.file, vipNotice: '' };
    }
    const id = keyFor(`${platform}:${track.localFileId || saved?.id || track.hash}`),
      file = path.join(this.root(user), id + '.mp3');
    // 在线播放缓存也要逐次确认会员权益，不能让以前生成的缓存绕过 VIP 歌曲限制。
    const playbackPlan = saved ? null : await this.media.qualityPlan(user, platform, track, ['320', '128'], '播放');
    if (playbackPlan && !playbackPlan.qualities.length && playbackPlan.blocked.length)
      throw new AppError(playbackPlan.notice, 403, 'VIP_REQUIRED');
    if (fs.existsSync(file)) {
      const now = new Date();
      fs.utimesSync(file, now, now);
      this.lease(file);
      return { file, vipNotice: playbackPlan?.notice || '' };
    }
    const pendingKey = user.uid + ':' + id;
    if (this.pending.has(pendingKey)) return this.pending.get(pendingKey);
    const promise = (async () => {
      let part, vipNotice = '';
      const output = file + '.tmp.mp3';
      try {
        if (!saved) {
          const result = await this.media.fetchAudio(user, platform, track, this.root(user), {
            qualities: ['320', '128'], action: '播放', qualityPlan: playbackPlan,
          });
          part = result.part;
          vipNotice = result.vipNotice || '';
        }
        await ffmpeg(['-v', 'error', '-i', saved?.file || part, '-map', '0:a:0', '-c:a', 'libmp3lame', '-b:a', '192k', '-y', output]);
        fs.renameSync(output, file);
        this.lease(file);
        await this.clean(user);
        return { file, vipNotice: vipNotice || '' };
      } finally {
        if (part) fs.rmSync(part, { force: true });
        fs.rmSync(output, { force: true });
        this.pending.delete(pendingKey);
      }
    })();
    this.pending.set(pendingKey, promise);
    return promise;
  }
  close() {
    clearInterval(this.timer);
  }
}
module.exports = { Cache };
