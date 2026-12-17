'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { atomicWrite, keyFor, AppError } = require('./common.cjs');
const { windowFromTime } = require('./claim-window.cjs');
const defaults = {
  platform: 'lite',
  quality: 'highest',
  downloadFilename: 'artist-title',
  // 已下线的「附带音质尾巴」：字段保留只为兼容旧数据，值恒为 false
  downloadQualitySuffix: false,
  // 下载时按歌手建一级目录：梁静茹/梁静茹-勇气.mp3
  downloadArtistFolder: true,
  concurrency: 2,
  lyrics: true,
  cover: true,
  tags: true,
  mp3: false,
  schedule: false,
  syncTime: '02:00',
  conceptVipClaim: false,
  conceptVipClaimStart: '02:30',
  conceptVipClaimEnd: '03:30',
  cacheAutoClean: true,
  playbackPrefetch: true,
  cacheMaxMB: 1024,
  cacheMaxAge: 7,
  theme: 'light',
};
class Store {
  constructor(dir, musicRoot) {
    this.dir = dir;
    this.musicRoot = musicRoot;
    this.users = new Map();
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const keyfile = path.join(dir, 'master.key');
    if (!fs.existsSync(keyfile)) atomicWrite(keyfile, crypto.randomBytes(32));
    this.key = fs.readFileSync(keyfile);
    if (this.key.length !== 32) throw new Error('账号密钥文件无效');
    const usersDir = path.join(dir, 'users');
    fs.mkdirSync(usersDir, { recursive: true, mode: 0o700 });
    for (const name of fs.readdirSync(usersDir)) {
      if (!/^[a-f0-9]{32}$/.test(name)) continue;
      const file = path.join(usersDir, name, 'state.json');
      if (fs.existsSync(file)) {
        const user = JSON.parse(fs.readFileSync(file));
        this.migrate(user);
        this.users.set(String(user.uid), user);
      }
    }
  }
  user(uid) {
    uid = String(uid);
    if (!this.users.has(uid)) {
      const user = {
        uid,
        settings: { ...defaults, directory: path.join(this.musicRoot, keyFor(uid)) },
        library: [],
        queue: [],
        tracks: {},
        playlists: [],
        lastSync: null,
        lastVipClaim: null,
      };
      this.users.set(uid, user);
      this.save(user);
    }
    const user = this.users.get(uid);
    this.migrate(user);
    user.settings = { ...defaults, ...user.settings };
    user.lastVipClaim ??= null;
    return user;
  }
  // 旧版只保存单一领取时间，升级为「开始/结束」窗口，避免已有用户的计划失效
  migrate(user) {
    const settings = user.settings || (user.settings = {});
    if (settings.conceptVipClaimStart === undefined && typeof settings.conceptVipClaimTime === 'string') {
      const window = windowFromTime(settings.conceptVipClaimTime);
      if (window) Object.assign(settings, window);
    }
    delete settings.conceptVipClaimTime;
    // 音质尾巴已永久关闭，旧用户里残留的 true 一律清掉，避免升级后文件名又变
    settings.downloadQualitySuffix = false;
    if (typeof settings.downloadArtistFolder !== 'boolean') settings.downloadArtistFolder = true;
  }
  file(user, name) {
    return path.join(this.dir, 'users', keyFor(user.uid), name);
  }
  save(user) {
    atomicWrite(this.file(user, 'state.json'), JSON.stringify(user));
  }
  account(user, platform) {
    const file = this.file(user, `${platform}.account`);
    if (!fs.existsSync(file)) return null;
    const bytes = fs.readFileSync(file);
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.key, bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(`${user.uid}:${platform}`));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString());
  }
  saveAccount(user, platform, account) {
    const iv = crypto.randomBytes(12),
      cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(Buffer.from(`${user.uid}:${platform}`));
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(account)), cipher.final()]);
    atomicWrite(this.file(user, `${platform}.account`), Buffer.concat([iv, cipher.getAuthTag(), encrypted]));
  }
  logout(user, platform) {
    fs.rmSync(this.file(user, `${platform}.account`), { force: true });
  }
  publicAccount(user, platform) {
    const a = this.account(user, platform);
    return a?.cookie?.token && a.cookie.userid
      ? {
          loggedIn: true,
          userid: String(a.cookie.userid),
          nickname: a.nickname || '酷狗账号',
          avatar: a.avatar || '',
          platform,
          membership: a.membership || null,
          membershipTime: a.membershipTime || 0,
        }
      : { loggedIn: false, platform };
  }
  track(user, id) {
    const t = user.tracks[id];
    if (!t) throw new AppError('歌曲不存在，请刷新列表', 404);
    return t;
  }
  remember(user, tracks) {
    for (const t of tracks) if (t.hash) user.tracks[t.id] = t;
    this.save(user);
    return tracks;
  }
}
module.exports = { Store, defaults };
