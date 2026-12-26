'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const express = require('express');
if (!process.env.KUGOU_SOURCE_ROOT)
  process.env.KUGOU_SOURCE_ROOT = fs.existsSync(path.resolve(__dirname, '../../module'))
    ? path.resolve(__dirname, '../..')
    : path.join(__dirname, 'vendor/kugou');
const { Store } = require('./store.cjs');
const { ApiClient } = require('./api-client.cjs');
const { Directories } = require('./platform.cjs');
const { Catalog } = require('./catalog.cjs');
const { Media, detect } = require('./media.cjs');
const { Queue } = require('./queue.cjs');
const { Cache } = require('./cache.cjs');
const { Auth } = require('./auth.cjs');
const { PlayerDetails } = require('./player-details.cjs');
const radio = require('./radio.cjs');
const podcast = require('./podcast.cjs');
const podlib = require('./podlib.cjs');
const { deleteLibraryTracks, restoreLibraryMetadata, duplicatePlan, cleanDuplicates, mergeLibraryByPath, resolveLibraryRecord } = require('./library.cjs');
const { AppError, keyFor, realWithin, cookies } = require('./common.cjs');
const { isClaimDue, secondsOfDay, windowFromTime } = require('./claim-window.cjs');
const PREFIX = '/app/kugou-music';
const VERSION = require('../package.json').version;
const LOCAL_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_LOCAL_SESSIONS = 2048;
const logFiles = require('./log-files.cjs');
const { systemInfo, logFilename } = require('./system-info.cjs');
const { Logger, actor, secretsFrom } = require('./logger.cjs');
function csrfTokenMatches(expected, supplied) {
  if (typeof expected !== 'string' || typeof supplied !== 'string') return false;
  const expectedBytes = Buffer.from(expected, 'utf8');
  const suppliedBytes = Buffer.from(supplied, 'utf8');
  return expectedBytes.length === suppliedBytes.length && crypto.timingSafeEqual(expectedBytes, suppliedBytes);
}
function createApp(options = {}) {
  const native = options.native ?? process.env.FNOS_NATIVE === '1';
  const varDir = options.varDir || process.env.TRIM_PKGVAR || path.resolve(__dirname, '../.local/state');
  // 调度时钟可从外部注入，便于测试固定到某一时刻，避免依赖真实系统时间
  const clock = options.clock || (() => new Date());
  const logger = options.logger || new Logger({ file: path.join(varDir, 'app.log') });
  const shares = (process.env.TRIM_DATA_SHARE_PATHS || '').split(':').filter(Boolean);
  const musicRoot = options.musicRoot || process.env.MUSIC_ROOT || shares[0] || path.resolve(varDir, 'music');
  fs.mkdirSync(musicRoot, { recursive: true, mode: 0o700 });
  const store = options.store || new Store(varDir, musicRoot),
    api = options.api || new ApiClient(store, logger),
    directories = new Directories(store, native),
    catalog = new Catalog(store, api),
    auth = new Auth(store, api, logger),
    media = new Media(store, api, directories, catalog, auth),
    queue = new Queue(store, media, directories, logger),
    cache = new Cache(store, media, directories, logger);
  const playerDetails = new PlayerDetails(store, api, directories, cache);
  for (const user of store.users.values()) {
    if (user.lastVipClaim?.state === 'running') {
      user.lastVipClaim = { ...user.lastVipClaim, state: 'failed', message: '服务在领取请求完成前重启', time: Date.now() };
      store.save(user);
    }
  }
  const app = express();
  const sessions = new Map(),
    csrf = new Map(),
    vipClaiming = new Set(),
    vipManualRequests = new Map();
  const sessionTtlMs = Number.isSafeInteger(options.sessionTtlMs) && options.sessionTtlMs > 0
      ? options.sessionTtlMs
      : LOCAL_SESSION_TTL_MS,
    maxLocalSessions = Number.isSafeInteger(options.maxLocalSessions) && options.maxLocalSessions > 0
      ? options.maxLocalSessions
      : MAX_LOCAL_SESSIONS,
    sessionNow = options.sessionNow || Date.now;
  let shutting = false;
  const pruneExpiredSessions = (now = sessionNow()) => {
    for (const [token, session] of sessions) if (session.expiresAt <= now) sessions.delete(token);
  };
  const issueLocalSession = (res) => {
    const now = sessionNow();
    pruneExpiredSessions(now);
    while (sessions.size >= maxLocalSessions) sessions.delete(sessions.keys().next().value);
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, { uid: 'local', expiresAt: now + sessionTtlMs });
    res.cookie('kugou_session', token, { httpOnly: true, sameSite: 'strict', path: PREFIX, maxAge: sessionTtlMs });
    return token;
  };
  app.disable('x-powered-by');
  const routes = [];
  app.use((req, res, next) => {
    const pathname = req.path.startsWith(PREFIX + '/api/') ? req.path.slice((PREFIX + '/api').length) : '';
    const matched = routes.find(r => r.method === req.method.toLowerCase() && r.pattern.test(pathname));
    if (!pathname && !req.path.startsWith(PREFIX + '/api')) return next();
    const context = { requestId: crypto.randomUUID(), method: req.method,
      operation: matched?.url || '(unmatched)' };
    req.logContext = context;
    res.setHeader('X-Request-Id', context.requestId);
    const started = performance.now();
    let recorded = false;
    const finish = aborted => {
      if (recorded) return;
      recorded = true;
      const status = aborted ? 499 : res.statusCode;
      const poll = ['/logs', '/logs/dates', '/logs/export', '/state', '/auth/check', '/audio/:id', '/library/:id/audio'].includes(context.operation)
        || (context.operation === '/library/scan' && req.method === 'GET');
      if (status < 400 && poll) return;
      const secrets = [...secretsFrom(req.body), ...secretsFrom(req.query), ...secretsFrom(req.headers)];
      logger.write(status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info', 'request', {
        ...context, status, result: aborted ? 'aborted' : status >= 400 ? 'failed' : 'success',
        durationMs: Math.round(performance.now() - started), error: req.logError,
        secrets,
      });
    };
    res.once('finish', () => finish(false));
    res.once('close', () => finish(!res.writableFinished));
    logger.run(context, next);
  });
  app.use(express.json({ limit: '64kb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data: https: http:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'"
    );
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.get('/health', (_, res) => res.json({ ok: !shutting, version: VERSION }));
  app.use(PREFIX, (req, res, next) => {
    try {
      let uid;
      if (native) {
        uid = req.get('X-Trim-Userid');
        if (!/^\d+$/.test(uid || '')) throw new AppError('请通过飞牛桌面登录后打开应用', 401, 'NAS_LOGIN_REQUIRED');
      } else {
        const token = cookies(req.headers.cookie).kugou_session;
        const now = sessionNow();
        pruneExpiredSessions(now);
        const session = token && sessions.get(token);
        if (session && session.expiresAt > now) {
          uid = session.uid;
        } else if (!token && ['GET', 'HEAD'].includes(req.method) &&
          String(req.originalUrl || '').split('?')[0] === `${PREFIX}/api/state`) {
          uid = sessions.get(issueLocalSession(res)).uid;
        } else {
          if (token) sessions.delete(token);
          res.clearCookie('kugou_session', { httpOnly: true, sameSite: 'strict', path: PREFIX });
          throw new AppError(token ? '会话已失效，请刷新应用页面' : '请先打开应用页面', 401,
            token ? 'SESSION_EXPIRED' : 'SESSION_REQUIRED');
        }
      }
      if (req.logContext) req.logContext.actor = actor(uid);
      req.user = store.user(uid);
      if (!csrf.has(uid)) csrf.set(uid, crypto.randomBytes(32).toString('hex'));
      req.csrf = csrf.get(uid);
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        if (!csrfTokenMatches(req.csrf, req.get('X-CSRF-Token'))) throw new AppError('页面已失效，请刷新后重试', 403, 'CSRF_INVALID');
        const origin = req.get('Origin');
        if (origin) {
          // fnOS rewrites Host for its Unix-socket proxy. A same-origin browser
          // request retains our app URL in Referer; the per-user CSRF token is
          // still mandatory and cannot be read by a different origin.
          const referer = native && req.get('Referer') ? new URL(req.get('Referer')) : null;
          const appReferer = referer && referer.pathname.startsWith(PREFIX + '/');
          const validOrigin = appReferer ? new URL(origin).origin === referer.origin : new URL(origin).host === req.get('Host');
          if (!validOrigin || ['cross-site', 'same-site'].includes(req.get('Sec-Fetch-Site'))) throw new AppError('请求来源不匹配', 403);
        }
      }
      next();
    } catch (e) {
      next(e);
    }
  });
  const router = express.Router();
  const route = (method, url, fn) => {
    routes.push({ method, url, pattern: new RegExp('^' + url.split('/').map(part => part.startsWith(':') ? '[^/]+' : part).join('/') + '/?$') });
    router[method](url, (req, res, next) => {
      const context = req.logContext;
      const selected = req.body?.platform || req.query.platform || req.user.settings.platform;
      if (context) {
        if (['lite', 'standard'].includes(selected)) context.platform = selected;
        if (req.params.id) context.target = actor(req.params.id);
        if (['pause', 'resume', 'retry', 'cancel'].includes(req.params.action)) context.action = req.params.action;
        if (['password', 'sms', 'token', 'wechatCode', 'qqToken', 'kugou', 'wechat', 'qq'].includes(req.body?.method)) context.loginMethod = req.body.method;
        if (Array.isArray(req.body?.ids)) context.selectedCount = req.body.ids.length;
        if (url === '/settings') context.changedFields = Object.keys(req.body).filter(k =>
          ['lyrics', 'cover', 'tags', 'mp3', 'schedule', 'cacheAutoClean', 'playbackPrefetch', 'concurrency', 'downloadFilename', 'downloadArtistFolder',
            'cacheMaxMB', 'cacheMaxAge', 'platform', 'quality', 'theme', 'syncTime', 'directory',
            'conceptVipClaim', 'conceptVipClaimStart', 'conceptVipClaimEnd', 'conceptVipClaimTime'].includes(k));
        context.secrets = [...secretsFrom(req.body), ...secretsFrom(req.query), ...secretsFrom(req.headers)];
      }
      Promise.resolve().then(() => fn(req, res)).catch(next);
    });
  };
  const platform = (req) => {
    const p = req.body?.platform || req.query.platform || req.user.settings.platform;
    if (!['lite', 'standard'].includes(p)) throw new AppError('请选择有效的酷狗版本');
    return p;
  };
  const page = (req) => Math.max(1, Math.min(1000, parseInt(req.query.page) || 1));
  const metadataRestored = new Map();
  const localDate = (date = new Date()) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  async function claimConceptVip(user, date, source) {
    const previous = user.lastVipClaim;
    if (previous?.date === date && ['done', 'member'].includes(previous.state)) return previous;
    if (vipClaiming.has(user.uid)) return user.lastVipClaim;
    if (!store.publicAccount(user, 'lite').loggedIn) {
      user.lastVipClaim = { date, state: 'skipped', message: '概念版账号未登录，本次未请求。', time: Date.now() };
      store.save(user);
      logger.warn('concept_vip.claim.skipped', { actor: actor(user.uid), platform: 'lite', date, reason: 'not_logged_in', source });
      return user.lastVipClaim;
    }

    vipClaiming.add(user.uid);
    const saveResult = (state, message = '') => {
      user.lastVipClaim = { date, state, message: String(message).slice(0, 240), time: Date.now() };
      store.save(user);
      return user.lastVipClaim;
    };
    user.lastVipClaim = { date, state: 'running', message: '正在核验概念版会员状态', time: Date.now() };
    store.save(user);
    logger.info('concept_vip.claim.started', { actor: actor(user.uid), platform: 'lite', date, source });
    try {
      let membership;
      try {
        membership = await auth.membership(user, 'lite', true);
      } catch (e) {
        const message = `会员状态核验失败，未执行领取：${e.message || '接口暂不可用'}`;
        logger.warn('concept_vip.claim.skipped', { actor: actor(user.uid), platform: 'lite', date, reason: 'membership_check_failed', source, message });
        return saveResult('failed', message);
      }
      if (membership.active === true) {
        logger.info('concept_vip.claim.skipped', { actor: actor(user.uid), platform: 'lite', date, reason: 'already_member', source });
        return saveResult('member', '已检测到有效概念版会员，跳过领取。');
      }
      if (membership.available !== true || membership.active !== false) {
        const message = `无法确认是否已有概念版会员，未执行领取。${membership.message ? ` ${membership.message}` : ''}`;
        logger.warn('concept_vip.claim.skipped', { actor: actor(user.uid), platform: 'lite', date, reason: 'membership_unknown', source, message });
        return saveResult('failed', message);
      }

      if (source === 'manual') {
        const lastRequest = vipManualRequests.get(user.uid) || 0;
        if (Date.now() - lastRequest < 60000) return saveResult('failed', '刚提交过领取请求，请稍后再试。');
        vipManualRequests.set(user.uid, Date.now());
      }
      const result = await api.call(user, 'lite', 'youth_day_vip', { receive_day: date });
      const hasStatus = result?.status !== undefined || result?.error_code !== undefined;
      const success = !!result && hasStatus &&
        (result.status === undefined || Number(result.status) === 1) &&
        (result.error_code === undefined || Number(result.error_code) === 0);
      const message = success ? '酷狗已确认今日领取请求。' : String(result?.error || result?.message || '上游未确认领取成功').slice(0, 240);
      const saved = saveResult(success ? 'done' : 'failed', message);
      const account = api.device(user, 'lite');
      account.membershipTime = 0;
      store.saveAccount(user, 'lite', account);
      if (success) logger.info('concept_vip.claim.completed', { actor: actor(user.uid), platform: 'lite', date, source });
      else logger.warn('concept_vip.claim.failed', { actor: actor(user.uid), platform: 'lite', date, source, message });
      return saved;
    } catch (e) {
      const message = String(e.message || '领取请求失败').slice(0, 240);
      logger.error('concept_vip.claim.failed', { actor: actor(user.uid), platform: 'lite', date, source, error: e });
      return saveResult('failed', message);
    } finally {
      vipClaiming.delete(user.uid);
    }
  }
  route('get', '/logs/dates', async (req, res) => {
    res.set('Cache-Control', 'no-store').json({ dates: logFiles.days(logger.now()), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, system: systemInfo() });
  });
  route('get', '/logs', async (req, res) => {
    const result = await logFiles.page(logger.directory, { date: req.query.date, category: req.query.category, cursor: req.query.cursor, uid: actor(req.user.uid), now: logger.now() });
    res.set('Cache-Control', 'no-store').json(result);
  });
  route('get', '/logs/export', async (req, res) => {
    const date = logFiles.validateDate(req.query.date, logger.now());
    res.set({ 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${logFilename(date)}"`, 'X-Content-Type-Options': 'nosniff' });
    res.write(`酷狗概念版 ${date} · ${Intl.DateTimeFormat().resolvedOptions().timeZone}\n当前用户操作和服务日志 · 全部分类 · 时间从新到旧\n\n`);
    for await (const { record } of logFiles.visibleRecords(logger.directory, date, actor(req.user.uid))) {
      if (res.destroyed) break;
      if (!res.write(JSON.stringify({ ...record, category: logFiles.categoryNames[record.level] }) + '\n')) {
        await new Promise(resolve => { const done = () => { res.off('drain', done); res.off('close', done); resolve(); }; res.once('drain', done); res.once('close', done); });
      }
    }
    res.end();
  });
  /* —— 网络电台 —— */
  route('get', '/radio/stations', (req, res) => {
    try {
      res.json({ stations: radio.listStations(req.user.uid) });
    } catch (error) {
      res.status(500).json({ error: { message: error.message || '读取收藏失败' } });
    }
  });
  route('post', '/radio/stations', (req, res) => {
    try {
      res.json({ station: radio.addStation(req.user.uid, req.body || {}), stations: radio.listStations(req.user.uid) });
    } catch (error) {
      res.status(400).json({ error: { message: error.message || '添加失败' } });
    }
  });
  route('post', '/radio/stations/:id/update', (req, res) => {
    try {
      res.json({ station: radio.updateStation(req.user.uid, req.params.id, req.body || {}), stations: radio.listStations(req.user.uid) });
    } catch (error) {
      res.status(400).json({ error: { message: error.message || '更新失败' } });
    }
  });
  route('post', '/radio/stations/:id/delete', (req, res) => {
    try {
      const ok = radio.removeStation(req.user.uid, req.params.id);
      if (!ok) {
        res.status(404).json({ error: { message: '电台不存在' } });
        return;
      }
      res.json({ stations: radio.listStations(req.user.uid) });
    } catch (error) {
      res.status(500).json({ error: { message: error.message || '删除失败' } });
    }
  });
  route('get', '/radio/featured', (req, res) => {
    res.json({ stations: radio.featured(), source: 'featured' });
  });
  route('get', '/radio/search', async (req, res) => {
    try {
      const result = await radio.search({
        q: req.query.q,
        tag: req.query.tag,
        countrycode: req.query.countrycode,
        limit: req.query.limit,
        offset: req.query.offset,
        order: req.query.order,
      });
      res.json(result);
    } catch {
      res.json({ stations: [], source: 'directory', notice: '公共目录暂时连不上，稍后再试，可先听收藏频道。' });
    }
  });
  route('get', '/radio/hot', async (req, res) => {
    try {
      res.json(await radio.hot({ scope: req.query.scope, limit: req.query.limit, offset: req.query.offset }));
    } catch {
      res.json({ stations: [], source: 'directory', notice: '热门目录暂时连不上，稍后再试。' });
    }
  });
  route('post', '/radio/resolve', async (req, res) => {
    try {
      res.json({ streamUrl: await radio.resolveStream(req.body?.url) });
    } catch (error) {
      res.status(400).json({ error: { message: error.message || '解析失败' } });
    }
  });
  /* —— 直播流转发（普通流与 HLS 分片共用）—— */
  async function pipeRemote(req, res, target) {
    let parsed;
    try {
      parsed = new URL(target);
    } catch {
      res.status(400).json({ error: { message: '无效的电台地址' } });
      return;
    }
    if (!/^https?:$/.test(parsed.protocol)) {
      res.status(400).json({ error: { message: '只支持 http/https 流' } });
      return;
    }
    const host = parsed.hostname.toLowerCase();
    const privateHost = /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.)/.test(host)
      || /^172\.(1[6-9]|2\d|3[01])\./.test(host)
      || host === '::1' || host === '[::1]';
    if (privateHost) {
      res.status(403).json({ error: { message: '不允许访问内网地址' } });
      return;
    }
    const controller = new AbortController();
    const connectTimer = setTimeout(() => controller.abort(), 15000);
    res.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });
    const headers = {
      'User-Agent': `Mozilla/5.0 (compatible; kugou-music-fnos/${VERSION}; +fnOS)`,
      Accept: '*/*',
    };
    if (req.headers.range) headers.Range = req.headers.range;
    let upstream;
    try {
      upstream = await fetch(target, { headers, redirect: 'follow', signal: controller.signal });
    } catch {
      clearTimeout(connectTimer);
      if (!res.headersSent) res.status(502).json({ error: { message: '电台连接失败' } });
      return;
    }
    clearTimeout(connectTimer);
    if (!upstream.ok && upstream.status !== 206) {
      if (!res.headersSent) res.status(502).json({ error: { message: `电台返回 ${upstream.status}` } });
      return;
    }
    res.status(upstream.status === 206 ? 206 : 200);
    for (const name of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'icy-name', 'icy-br']) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    res.setHeader('cache-control', 'no-store');
    if (!upstream.body) {
      res.end();
      return;
    }
    try {
      await pipeline(Readable.fromWeb(upstream.body), res);
    } catch {
      if (!res.destroyed) res.destroy();
    }
  }
  /* —— HLS：播放列表改写 + 分片转发 ——
     hls.js 只认同源地址，这里把 m3u8 里的相对/绝对地址改写成走本应用代理 */
  function rewritePlaylist(text, baseUrl) {
    let master = false;
    const body = String(text || '')
      .split(/\r?\n/)
      .map((line) => {
        if (/^#EXT-X-STREAM-INF/i.test(line)) master = true;
        if (/^#/.test(line)) {
          return line.replace(/URI="([^"]+)"/g, (all, uri) => {
            let abs = uri;
            try {
              abs = new URL(uri, baseUrl).toString();
            } catch {
              /* keep */
            }
            return `URI="${PREFIX}/api/radio/hls/seg?url=${encodeURIComponent(abs)}"`;
          });
        }
        const value = line.trim();
        if (!value) return line;
        let abs = value;
        try {
          abs = new URL(value, baseUrl).toString();
        } catch {
          return line;
        }
        const kind = master ? 'playlist' : 'seg';
        return `${PREFIX}/api/radio/hls/${kind}?url=${encodeURIComponent(abs)}`;
      })
      .join('\n');
    return { master, body };
  }
  route('get', '/radio/hls/playlist', async (req, res) => {
    const target = String(req.query.url || '');
    try {
      const response = await fetch(target, {
        headers: { 'User-Agent': `Mozilla/5.0 (compatible; kugou-music-fnos/${VERSION}; +fnOS)`, Accept: '*/*' },
        redirect: 'follow',
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = (await response.text()).slice(0, 300000);
      const { body } = rewritePlaylist(text, response.url || target);
      res.setHeader('content-type', 'application/vnd.apple.mpegurl');
      res.setHeader('cache-control', 'no-store');
      res.send(body);
    } catch (error) {
      if (!res.headersSent) res.status(502).json({ error: { message: `播放列表读取失败：${error.message}` } });
    }
  });
  route('get', '/radio/hls/seg', async (req, res) => {
    await pipeRemote(req, res, String(req.query.url || ''));
  });
  route('get', '/radio/catalog', async (req, res) => {
    res.json(radio.catalog({
      group: req.query.group,
      q: req.query.q,
      offset: req.query.offset,
      limit: req.query.limit,
    }));
  });
  route('get', '/radio/check', async (req, res) => {
    const url = String(req.query.url || '');
    if (!/^https?:\/\//i.test(url)) {
      res.status(400).json({ ok: false, detail: '地址无效' });
      return;
    }
    try {
      res.json(await radio.check(url));
    } catch (error) {
      res.json({ ok: false, detail: error?.message || '检测失败' });
    }
  });
  route('get', '/radio/china', async (req, res) => {
    try {
      res.json(await radio.china({ limit: req.query.limit }));
    } catch (error) {
      res.json({ stations: [], source: 'cnr', notice: '国内台列表暂时取不到，稍后再试。' });
    }
  });
  route('get', '/radio/stream', async (req, res) => {
    await pipeRemote(req, res, String(req.query.url || ''));
  });
  /* —— 播客 —— */
  route('get', '/podcast/featured', async (req, res) => {
    try {
      res.json(await podcast.featured());
    } catch {
      res.json({ shows: [], notice: '精选播客暂时取不到，稍后再试。' });
    }
  });
  route('get', '/podcast/search', async (req, res) => {
    try {
      res.json(await podcast.search(req.query.q));
    } catch {
      res.json({ shows: [], notice: '播客搜索暂时不可用，稍后再试。' });
    }
  });
  route('get', '/podcast/show', async (req, res) => {
    try {
      res.json(await podcast.show(req.query.feed));
    } catch (error) {
      res.status(400).json({ error: { message: error.message || '订阅读取失败' } });
    }
  });
  route('get', '/podcast/library', async (req, res) => {
    try {
      res.json({ shows: await podlib.list(req.user.uid) });
    } catch (error) {
      res.status(500).json({ error: { message: error.message || '读取订阅失败' } });
    }
  });
  route('post', '/podcast/library/add', async (req, res) => {
    try {
      res.json({ shows: await podlib.add(req.user.uid, req.body || {}) });
    } catch (error) {
      res.status(400).json({ error: { message: error.message || '添加失败' } });
    }
  });
  route('post', '/podcast/library/remove', async (req, res) => {
    try {
      res.json({ shows: await podlib.remove(req.user.uid, (req.body || {}).feed) });
    } catch (error) {
      res.status(400).json({ error: { message: error.message || '删除失败' } });
    }
  });
  route('get', '/podcast/stream', async (req, res) => {
    const target = String(req.query.url || '');
    let parsed;
    try {
      parsed = new URL(target);
    } catch {
      res.status(400).json({ error: { message: '无效的音频地址' } });
      return;
    }
    if (!/^https?:$/.test(parsed.protocol)) {
      res.status(400).json({ error: { message: '只支持 http/https 音频' } });
      return;
    }
    const host = parsed.hostname.toLowerCase();
    const privateHost = /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.)/.test(host)
      || /^172\.(1[6-9]|2\d|3[01])\./.test(host)
      || host === '::1' || host === '[::1]';
    if (privateHost) {
      res.status(403).json({ error: { message: '不允许访问内网地址' } });
      return;
    }
    const controller = new AbortController();
    const connectTimer = setTimeout(() => controller.abort(), 15000);
    res.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });
    const headers = { 'User-Agent': podcast.IOS_UA, Accept: '*/*' };
    if (req.headers.range) headers.Range = req.headers.range;
    let upstream;
    try {
      upstream = await fetch(target, { headers, redirect: 'follow', signal: controller.signal });
    } catch {
      clearTimeout(connectTimer);
      if (!res.headersSent) res.status(502).json({ error: { message: '音频连接失败' } });
      return;
    }
    clearTimeout(connectTimer);
    if (!upstream.ok && upstream.status !== 206) {
      if (!res.headersSent) res.status(502).json({ error: { message: `音频返回 ${upstream.status}` } });
      return;
    }
    const reqRange = String(req.headers.range || '').trim();
    const wholeFile = !reqRange || /^bytes=0-$/.test(reqRange);
    if (wholeFile) {
      // 整段请求按普通 200 + Content-Length 返回（与静态文件一致），
      // 否则 Chrome 的 <audio> 会一直等待而无法开始解码
      res.status(200);
      const ct = upstream.headers.get('content-type');
      res.setHeader('content-type', ct || 'audio/mp4');
      const cr = String(upstream.headers.get('content-range') || '');
      const totalMatch = cr.match(/\/(\d+)$/);
      const total = totalMatch ? Number(totalMatch[1]) : Number(upstream.headers.get('content-length') || 0);
      if (total) res.setHeader('content-length', String(total));
      res.setHeader('accept-ranges', 'bytes');
    } else {
      res.status(upstream.status === 206 ? 206 : 200);
      for (const name of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
        const value = upstream.headers.get(name);
        if (value) res.setHeader(name, value);
      }
      if (!upstream.headers.get('content-type')) res.setHeader('content-type', 'audio/mp4');
    }
    res.setHeader('cache-control', 'no-store');
    if (!upstream.body) {
      res.end();
      return;
    }
    try {
      await pipeline(Readable.fromWeb(upstream.body), res);
    } catch {
      if (!res.destroyed) res.destroy();
    }
  });
  route('get', '/state', async (req, res) => {
    const user = req.user;
    let visibleLibrary = await directories.visible(user, user.library);
    if (metadataRestored.get(user.uid) !== visibleLibrary.length && (visibleLibrary.length || !user.library.length)) {
      metadataRestored.set(user.uid, visibleLibrary.length);
      if (await restoreLibraryMetadata(user, visibleLibrary, directories)) store.save(user);
    }
    const consolidation = mergeLibraryByPath(user, visibleLibrary);
    if (consolidation.merged) {
      directories.visibility.delete(user.uid);
      store.save(user);
      visibleLibrary = await directories.visible(user, user.library, true);
      metadataRestored.set(user.uid, visibleLibrary.length);
      logger.info('library.records.consolidated', { actor: actor(user.uid), removedRecords: consolidation.merged });
    }
    const libraryAccess = await directories.diagnose(user, user.library, visibleLibrary);
    let storage = null;
    try {
      const s = fs.statfsSync(user.settings.directory);
      storage = { free: Number(s.bavail) * Number(s.bsize), total: Number(s.blocks) * Number(s.bsize) };
    } catch {}
    res.json({
      csrf: req.csrf,
      native,
      version: VERSION,
      playbackScope: keyFor(user.uid),
      settings: user.settings,
      accounts: { lite: store.publicAccount(user, 'lite'), standard: store.publicAccount(user, 'standard') },
      cache: cache.stats(user),
      queue: queue.public(user),
      library: visibleLibrary.map(({ file, directory, ...t }) => t),
      libraryAccess,
      storage,
      lastSync: user.lastSync,
      lastVipClaim: user.lastVipClaim,
      today: localDate(),
    });
  });
  route('post', '/settings', async (req, res) => {
    const changes = req.body;
    const s = { ...req.user.settings };
    for (const k of ['lyrics', 'cover', 'tags', 'mp3', 'schedule', 'cacheAutoClean', 'playbackPrefetch', 'conceptVipClaim', 'downloadArtistFolder'])
      if (k in changes) {
        if (typeof changes[k] !== 'boolean') throw new AppError('设置值无效');
        s[k] = changes[k];
      }
    for (const [k, min, max] of [
      ['concurrency', 1, 4],
      ['cacheMaxMB', 128, 102400],
      ['cacheMaxAge', 1, 365],
    ])
      if (k in changes) {
        const n = Number(changes[k]);
        if (!Number.isInteger(n) || n < min || n > max) throw new AppError('设置值超出范围');
        s[k] = n;
      }
    s.downloadQualitySuffix = false;
    if ('platform' in changes) s.platform = platform(req);
    if ('quality' in changes) {
      if (!['highest', 'super', 'high', 'flac', '320', '128'].includes(changes.quality)) throw new AppError('音质无效');
      s.quality = changes.quality;
    }
    if ('downloadFilename' in changes) {
      if (!['title', 'artist-title', 'title-artist'].includes(changes.downloadFilename)) throw new AppError('下载文件名格式无效');
      s.downloadFilename = changes.downloadFilename;
    }
    if ('theme' in changes && ['light', 'dark'].includes(changes.theme)) s.theme = changes.theme;
    if ('syncTime' in changes) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(changes.syncTime)) throw new AppError('时间无效');
      // 改了同步时间就允许当天再跑一次，否则「今天已经同步过」会一直挡住新时间
      if (s.syncTime !== changes.syncTime && req.user.lastSync?.date === localDate(clock())) req.user.lastSync = null;
      s.syncTime = changes.syncTime;
    }
    if ('conceptVipClaimTime' in changes) {
      // 兼容旧版前端提交的单一时间：以该时间为起点展开为 30 分钟窗口
      const legacy = windowFromTime(changes.conceptVipClaimTime);
      if (!legacy) throw new AppError('时间无效');
      Object.assign(s, legacy);
    }
    for (const k of ['conceptVipClaimStart', 'conceptVipClaimEnd'])
      if (k in changes) {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(changes[k]))) throw new AppError('时间无效');
        s[k] = changes[k];
      }
    if (s.conceptVipClaimEnd <= s.conceptVipClaimStart) throw new AppError('领取时间范围需结束时间晚于开始时间，且不能跨天');
    if ('directory' in changes) {
      if (Array.isArray(changes.directory)) throw new AppError('只能选择一个音乐存储目录');
      if (typeof changes.directory !== 'string' || !changes.directory.trim()) throw new AppError('请填写音乐存储目录的完整路径');
      const previous = req.user.settings.directory;
      s.directory = await directories.authorize(req.user, changes.directory, true);
      if (s.directory !== previous) {
        if ([...queue.active.values()].some((a) => a.uid === req.user.uid)) throw new AppError('请先暂停下载，等待任务停止后再替换存储位置', 409);
        const stale = req.user.queue.filter((job) => job.state !== 'done' && job.directory === previous);
        for (const job of req.user.queue) if (job.state !== 'done') job.directory = s.directory;
        // 旧目录中的临时分片不会再有任务续写，尽力清理；失败不影响切换结果
        await queue.cleanupParts(req.user, previous, stale.map((job) => job.playlistName));
      }
    }
    const directoryChanged = req.user.settings.directory !== s.directory;
    req.user.settings = s;
    if (directoryChanged) directories.invalidate(req.user.uid);
    store.save(req.user);
    // 仅当缓存相关设置发生变化时才扫描缓存目录，避免改主题/音质也触发清理
    if (['cacheAutoClean', 'cacheMaxMB', 'cacheMaxAge'].some((k) => k in changes)) await cache.clean(req.user);
    res.json(s);
  });
  route('get', '/directories', async (req, res) => {
    res.json(await directories.list(req.user, { fresh: req.query.refresh === '1' }));
  });
  // 手动「立即同步」：校验后立即返回，真正的抓取在后台跑，进度看 /state 的 lastSync
  route('post', '/sync', async (req, res) => {
    api.requireLogin(req.user, platform(req));
    if (syncing.has(req.user.uid)) throw new AppError('正在同步，请稍候', 409);
    const date = localDate(clock());
    runSync(req.user, date).catch(() => {});
    res.json({ started: true, date });
  });
  // 只读验证：复用 authorize 的完整校验链（绝对路径 / 存在 / 授权范围 / ACL / 读写），但不落盘设置
  route('post', '/directories/verify', async (req, res) => {
    const target = typeof req.body?.path === 'string' ? req.body.path.trim() : '';
    if (!target) throw new AppError('请填写音乐存储目录的完整路径');
    const real = await directories.authorize(req.user, target, true);
    let storage = null;
    try {
      const s = fs.statfsSync(real);
      storage = { free: Number(s.bavail) * Number(s.bsize), total: Number(s.blocks) * Number(s.bsize) };
    } catch {}
    res.json({ path: real, current: req.user.settings.directory, same: real === req.user.settings.directory, storage });
  });
  route('post', '/auth/qr', async (req, res) => res.json(await auth.qr(req.user, platform(req), req.body.method)));
  route('post', '/auth/check', async (req, res) => res.json(await auth.check(req.user, String(req.body.id))));
  route('post', '/auth/login', async (req, res) => res.json(await auth.login(req.user, platform(req), req.body.method, req.body)));
  route('post', '/auth/sms', async (req, res) => res.json(await auth.sms(req.user, platform(req), String(req.body.mobile))));
  route('post', '/auth/logout', async (req, res) => {
    const p = platform(req);
    for (const j of req.user.queue) if (j.platform === p && ['waiting', 'running', 'paused'].includes(j.state)) queue.action(req.user, j.id, 'pause');
    store.logout(req.user, p);
    res.json({ loggedIn: false });
  });
  route('get', '/membership', async (req, res) => res.json(await auth.membership(req.user, platform(req), req.query.refresh === '1')));
  route('post', '/vip-claim', async (req, res) => {
    if (platform(req) !== 'lite') throw new AppError('每日领取仅适用于酷狗音乐概念版');
    api.requireLogin(req.user, 'lite');
    const date = localDate(), previous = req.user.lastVipClaim;
    if (previous?.date === date && ['done', 'member'].includes(previous.state)) return res.json({ lastVipClaim: previous });
    res.json({ lastVipClaim: await claimConceptVip(req.user, date, 'manual') });
  });
  // 播放前确认：非概念版会员时领取当日权益，结果随响应返回，由前端提示再开始播放
  route('post', '/vip-claim/ensure', async (req, res) => {
    if (req.user.settings.platform !== 'lite' || !req.user.settings.conceptVipClaim)
      return res.json({ state: 'ignored', message: '未开启概念版每日领取', cached: true });
    const date = localDate(),
      previous = req.user.lastVipClaim;
    if (previous?.date === date) {
      // 当天已尝试过：成功或已是会员直接复用；失败/跳过至少间隔 10 分钟再试，避免每次切歌都打上游
      const settled = ['done', 'member', 'running'].includes(previous.state);
      if (settled || Date.now() - (previous.time || 0) < 10 * 60e3)
        return res.json({ state: previous.state, message: previous.message || '', cached: true });
    }
    if (!store.publicAccount(req.user, 'lite').loggedIn)
      return res.json({ state: 'skipped', message: '概念版账号未登录，未执行签到', cached: false });
    const claim = await claimConceptVip(req.user, date, 'playback');
    res.json({ state: claim.state, message: claim.message || '', cached: false });
  });
  route('get', '/recommend', async (req, res) => {
    const result = await catalog.recommendTracks(req.user, platform(req));
    res.json({ ...result, date: localDate() });
  });
  route('get', '/radio/classes', async (req, res) => {
    const p = platform(req);
    const result = await catalog.radioClasses(req.user, p);
    // 分类为空时把上游结构摘要记进日志，便于排查字段差异
    if (!result.classes.length) logger.warn('radio.classes.empty', { actor: actor(req.user.uid), platform: p, diagnostic: result.diagnostic });
    res.json(result);
  });
  route('get', '/scene/:id/tracks', async (req, res) => {
    if (!/^\d{1,10}$/.test(req.params.id)) throw new AppError('场景编号无效');
    res.json(await catalog.sceneTracks(req.user, platform(req), req.params.id, Math.max(1, Number(req.query.page) || 1)));
  });
  route('get', '/radio/red', async (req, res) => {
    const q = req.query;
    res.json(
      await catalog.redRadio(req.user, platform(req), {
        action: typeof q.action === 'string' ? q.action.slice(0, 32) : '',
        hash: q.hash,
        songid: q.songid,
        playtime: q.playtime,
        cur_mark: q.cur_mark,
        song_pool_id: q.song_pool_id,
        remain: q.remain,
        overplay: q.overplay === '1',
      })
    );
  });
  route('post', '/radio/feedback', async (req, res) => {
    const body = req.body || {};
    res.json(
      await catalog.redFeedback(req.user, platform(req), {
        action: typeof body.action === 'string' ? body.action : '',
        hash: typeof body.hash === 'string' ? body.hash : undefined,
        songid: body.songid === undefined || body.songid === null ? undefined : body.songid,
        cur_mark: typeof body.cur_mark === 'string' ? body.cur_mark : undefined,
      })
    );
  });
  route('get', '/radio/:fmid/tracks', async (req, res) => {
    if (!/^\d{1,10}$/.test(req.params.fmid)) throw new AppError('电台编号无效');
    const fmtype = Math.max(1, Number(req.query.fmtype) || 2);
    try {
      res.json(
        await catalog.radioTracks(
          req.user,
          platform(req),
          req.params.fmid,
          Math.max(0, Number(req.query.offset) || 0),
          Math.min(50, Math.max(1, Number(req.query.size) || 20)),
          { fmtype }
        )
      );
    } catch (error) {
      // 日志里只记 operation 无法定位是哪个分类，这里补上编号与类型
      logger.warn('radio.tracks.failed', {
        actor: actor(req.user.uid),
        platform: platform(req),
        fmid: req.params.fmid,
        fmtype,
        message: error.message,
      });
      throw error;
    }
  });
  route('get', '/playlists', async (req, res) => res.json(await catalog.playlists(req.user, platform(req))));
  route('post', '/favorites', async (req, res) => {
    const id = typeof req.body?.id === 'string' ? req.body.id : '';
    if (!id) throw new AppError('请选择要加入「我喜欢」的歌曲');
    res.json(await catalog.addToFavorites(req.user, platform(req), id));
  });
  route('get', '/favorites/ids', async (req, res) => res.json(await catalog.favoriteIds(req.user, platform(req))));
  route('post', '/favorites/remove', async (req, res) => {
    const id = typeof req.body?.id === 'string' ? req.body.id : '';
    if (!id) throw new AppError('请选择要移出的歌曲');
    res.json(await catalog.removeFromFavorites(req.user, platform(req), id));
  });
  route('post', '/playlists/tracks/remove', async (req, res) => {
    const playlist = typeof req.body?.playlist === 'string' ? req.body.playlist : '';
    const id = typeof req.body?.id === 'string' ? req.body.id : '';
    if (!playlist || !id) throw new AppError('请选择要移出的歌单和歌曲');
    res.json(await catalog.removeFromPlaylist(req.user, platform(req), playlist, id));
  });
  const getPlaylist = (req, id) => {
    const p = req.user.playlists.find((p) => p.id === id && p.platform === platform(req));
    if (!p) throw new AppError('请先刷新歌单', 404);
    return p;
  };
  route('get', '/playlists/:id/tracks', async (req, res) =>
    res.json({ tracks: await catalog.playlistTracks(req.user, getPlaylist(req, req.params.id), true) })
  );
  route('get', '/ranks', async (req, res) => res.json(await catalog.ranks(req.user, platform(req), req.query.refresh === '1')));
  route('get', '/new-songs', async (req, res) => res.json(await catalog.newSongs(req.user, platform(req), page(req))));
  // MV 以同源流转发：上游给的是 http 的临时地址，https 页面不能直接播放
  route('get', '/mv/:hash', async (req, res) => {
    const hash = String(req.params.hash || '').toUpperCase();
    if (!/^[A-F0-9]{32}$/.test(hash)) throw new AppError('MV 地址无效', 400);
    const target = await catalog.mvUrl(req.user, platform(req), hash);
    const headers = { 'User-Agent': 'Mozilla/5.0' };
    if (req.headers.range) headers.Range = req.headers.range;
    const upstream = await fetch(target, { headers, signal: AbortSignal.timeout(30000) });
    if (!upstream.ok && upstream.status !== 206) throw new AppError('MV 获取失败', 502);
    res.status(upstream.status);
    for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
      const v = upstream.headers.get(h);
      if (v) res.setHeader(h, v);
    }
    res.setHeader('Cache-Control', 'private, no-store');
    try {
      await pipeline(Readable.fromWeb(upstream.body), res);
    } catch (error) {
      if (!res.destroyed) throw error;
    }
  });
  route('get', '/ranks/:id/tracks', async (req, res) => {
    if (!/^\d+$/.test(req.params.id)) throw new AppError('榜单编号无效');
    res.json(await catalog.rankTracks(req.user, platform(req), req.params.id, page(req), req.query.all === '1'));
  });
  route('get', '/search', async (req, res) =>
    res.json(await catalog.search(req.user, platform(req), String(req.query.keyword || '').slice(0, 100), page(req)))
  );
  route('post', '/track-privileges', async (req, res) =>
    res.json(await catalog.trackPrivileges(req.user, platform(req), req.body?.ids))
  );
  route('post', '/downloads', async (req, res) => {
    const p = platform(req);
    api.requireLogin(req.user, p);
    await directories.authorize(req.user, req.user.settings.directory, true);
    let tracks = [],
      name = '选中歌曲';
    if (req.body.playlistId) {
      const list = getPlaylist(req, req.body.playlistId);
      tracks = await catalog.playlistTracks(req.user, list, true);
      name = list.name;
    } else if (req.body.allPlaylists) {
      const lists = await catalog.playlists(req.user, p);
      for (const list of lists) tracks.push(...(await catalog.playlistTracks(req.user, list, true)));
      name = '全部歌单';
    } else if (req.body.rankId) {
      tracks = (await catalog.rankTracks(req.user, p, String(req.body.rankId), 1, true)).tracks;
      name = '榜单下载';
    } else {
      if (!Array.isArray(req.body.ids) || req.body.ids.length > 1000) throw new AppError('请先选择歌曲');
      tracks = req.body.ids.map((id) => ({ ...store.track(req.user, id), platform: p }));
    }
    const quality = req.body.quality || req.user.settings.quality;
    const preflight = await media.preflightDownloads(req.user, p, tracks, quality);
    const queued = preflight.tracks.length ? queue.enqueue(req.user, preflight.tracks, { name, quality }) : { added: 0, skipped: 0 };
    res.json({
      ...queued,
      skippedVip: preflight.skippedVip,
      skippedUnverified: preflight.skippedUnverified,
      preflightNotice: preflight.notice,
    });
  });
  route('post', '/downloads/clear', async (req, res) => {
    if (req.body.confirm !== true) throw new AppError('请确认清除下载任务记录');
    res.json(await queue.clear(req.user, { scope: req.body.scope, ids: req.body.ids }));
  });
  route('post', '/downloads/:id/:action', async (req, res) => {
    if (!['pause', 'resume', 'retry', 'cancel'].includes(req.params.action)) throw new AppError('任务操作无效');
    if (['resume', 'retry'].includes(req.params.action)) {
      const eligibleStates = req.params.action === 'resume' ? ['paused'] : ['failed', 'cancelled'];
      const jobs = req.user.queue.filter((job) =>
        (req.params.id === 'all' || job.id === req.params.id) && eligibleStates.includes(job.state)
      );
      const groups = new Map();
      for (const job of jobs) {
        const key = `${job.platform}:${job.quality}`;
        if (!groups.has(key)) groups.set(key, { platform: job.platform, quality: job.quality, jobs: [] });
        groups.get(key).jobs.push(job);
      }
      for (const group of groups.values()) {
        const tracks = group.jobs.map((job) => ({ ...store.track(req.user, job.trackId), platform: group.platform }));
        const preflight = await media.preflightDownloads(req.user, group.platform, tracks, group.quality);
        if (preflight.tracks.length !== tracks.length)
          throw new AppError(preflight.notice || '歌曲会员权限未通过，任务未重新加入下载队列。', 403, 'VIP_REQUIRED');
      }
    }
    queue.action(req.user, req.params.id, req.params.action);
    res.json({ ok: true });
  });
  route('post', '/cache/clear', async (req, res) => res.json(await cache.clean(req.user, true)));
  route('get', '/player/:id/details', async (req, res) => {
    res.json(await playerDetails.details(req.user, req.params.id, req.query.local === '1', platform(req), req.query.words === '1', req.query.coverOnly === '1'));
  });
  route('get', '/player/:id/cover', async (req, res) => {
    const local = req.query.local === '1';
    const track = playerDetails.track(req.user, req.params.id, local);
    const file = await playerDetails.sidecar(req.user, track, local, '.jpg', 5e6);
    if (!file) throw new AppError('封面不存在', 404);
    res.sendFile(file, { headers: { 'Cache-Control': 'private, no-store' } });
  });
  // 封面同源代理：手机端页面常为 https，酷狗 CDN 封面多为 http，浏览器会按混合内容拦截
  route('get', '/image', async (req, res) => {
    let target;
    try {
      target = new URL(String(req.query.u || ''));
    } catch {
      throw new AppError('图片地址无效', 400);
    }
    if (!['http:', 'https:'].includes(target.protocol) || !/(^|\.)kugou\.com$/i.test(target.hostname)) {
      throw new AppError('不支持的图片来源', 400);
    }
    const upstream = await fetch(target, {
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'image/*' },
    });
    const type = upstream.headers.get('content-type') || '';
    if (!upstream.ok || !/^image\//i.test(type)) throw new AppError('封面获取失败', 502);
    const body = Buffer.from(await upstream.arrayBuffer());
    if (!body.length || body.length > 8e6) throw new AppError('封面获取失败', 502);
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.end(body);
  });
  route('post', '/playback', async (req, res) => {
    const t = store.track(req.user, req.body.id),
      p = platform(req);
    const local = cache.localTrack(req.user, t);
    const playbackAudio = await cache.audio(req.user, t, p);
    const file = playbackAudio.file;
    const saved = req.user.library.find((x) => x.file === file);
    res.json({
      url: `${PREFIX}/api/audio/${encodeURIComponent(t.id)}?platform=${p}`,
      format: path.extname(file).slice(1),
      quality: saved?.quality || saved?.format?.toUpperCase() || '192K',
      source: local ? 'local' : 'cache',
      vipNotice: playbackAudio.vipNotice || '',
    });
  });
  route('get', '/audio/:id', async (req, res) => {
    const { file } = await cache.audio(req.user, store.track(req.user, req.params.id), platform(req));
    cache.lease(file);
    res.sendFile(file, { headers: { 'Cache-Control': 'private, no-store' } });
  });
  route('post', '/library/delete', async (req, res) => {
    res.json(await deleteLibraryTracks(req.user, req.body.ids, req.body.confirm, directories, store));
  });
  // 重复文件：同 hash + 同音质存了多份时，保留一份，其余清理（只动本用户曲库里的文件）
  route('get', '/library/duplicates', async (req, res) => {
    const plan = duplicatePlan(req.user, [...store.users.values()]);
    res.json({
      count: plan.count,
      bytes: plan.bytes,
      groups: plan.groups,
      items: plan.removable.slice(0, 200).map((x) => ({ id: x.id, file: path.basename(x.file), bytes: x.bytes, missing: x.missing })),
    });
  });
  route('post', '/library/duplicates/clean', async (req, res) => {
    if (req.body?.confirm !== true) throw new AppError('请确认清理重复文件');
    const result = cleanDuplicates(req.user, directories, [...store.users.values()], store);
    logger.info('library.duplicates.cleaned', {
      actor: actor(req.user.uid), removed: result.removed, bytes: result.bytes, failed: result.failed.length,
    });
    res.json(result);
  });
  const libraryFile = async (req) => {
    const item = resolveLibraryRecord(req.user, req.params.id);
    if (!item) throw new AppError('文件记录不存在', 404);
    await directories.authorize(req.user, item.file);
    return item;
  };
  route('get', '/library/:id/file', async (req, res) => {
    const item = await libraryFile(req);
    res.download(item.file, path.basename(item.file));
  });
  route('get', '/library/:id/audio', async (req, res) => {
    const item = await libraryFile(req);
    const file = ['mp3', 'ogg', 'm4a', 'flac', 'wav'].includes(item.format)
      ? item.file
      : (await cache.audio(req.user, { ...item, localFileId: item.id }, item.platform)).file;
    cache.lease(file);
    res.sendFile(file, { headers: { 'Cache-Control': 'private, no-store' } });
  });
  route('get', '/library/export', async (req, res) => {
    const collectVisible = async (snapshot) => {
      const visible = native ? await directories.visible(req.user, snapshot, true, true) : [];
      for (const x of native ? [] : snapshot) {
        try {
          await directories.authorize(req.user, x.file);
          visible.push(x);
        } catch {}
      }
      return visible;
    };
    // Snapshot the whole library, independent of UI filtering/pagination.
    let snapshot = [...req.user.library];
    let visible = await collectVisible(snapshot);
    const consolidation = mergeLibraryByPath(req.user, visible);
    if (consolidation.merged) {
      snapshot = [...req.user.library];
      visible = await collectVisible(snapshot);
      store.save(req.user);
      logger.info('library.records.consolidated', { actor: actor(req.user.uid), removedRecords: consolidation.merged });
    }
    // Metadata must occupy one EXTINF line. A path containing a newline cannot
    // be represented safely in M3U8, so report it as skipped rather than inject.
    const line = (s) => String(s || '').replace(/[\r\n\0]/g, ' ');
    const rows = visible.filter((x) => typeof x.file === 'string' && !/[\r\n\0]/.test(x.file));
    const content = '#EXTM3U\n' + rows.map((x) => `#EXTINF:${Number.isFinite(x.duration) && x.duration >= 0 ? Math.round(x.duration) : -1},${line(x.artist)} - ${line(x.title)}\n${x.file}\n`).join('');
    const result = { filename: '曲库.m3u8', total: snapshot.length, count: rows.length, skipped: snapshot.length - rows.length,
      content, sha256: crypto.createHash('sha256').update(content).digest('hex') };
    // Fetch JSON from the app, then offer a user-initiated Blob download. Direct
    // navigation to an audio playlist can be intercepted as streaming media.
    if (req.query.format === 'json') return res.json(result);
    res.attachment(result.filename).type('application/octet-stream').send(Buffer.from(content, 'utf8'));
  });
  let scanning = new Set();
  route('post', '/library/scan', async (req, res) => {
    if (scanning.has(req.user.uid)) throw new AppError('曲库正在扫描，请稍候', 409);
    const root = await directories.authorize(req.user, req.user.settings.directory);
    scanning.add(req.user.uid);
    res.json({ started: true });
    logger.info('library.scan.started', { actor: actor(req.user.uid) });
    (async () => {
      let added = 0,
        checked = 0;
      try {
        const { parseFile } = await import('music-metadata');
        const indexedFiles = new Set();
        for (const item of req.user.library) {
          try {
            const real = fs.realpathSync(item.file);
            if (fs.statSync(real).isFile()) indexedFiles.add(real);
          } catch {}
        }
        const walk = async (dir) => {
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            if (checked >= 10000) return;
            if (entry.isSymbolicLink() || entry.name.startsWith('.')) continue;
            const file = path.join(dir, entry.name);
            if (entry.isDirectory()) {
              await walk(file);
              continue;
            }
            if (!/\.(flac|mp3|ogg|wav|m4a|dsf|dff)$/i.test(file)) continue;
            let real;
            try {
              real = fs.realpathSync(file);
              if (!fs.statSync(real).isFile() || indexedFiles.has(real)) continue;
            } catch {
              continue;
            }
            checked++;
            try {
              await directories.authorize(req.user, file);
              const fd = fs.openSync(file, 'r'),
                head = Buffer.alloc(16);
              fs.readSync(fd, head, 0, 16, 0);
              fs.closeSync(fd);
              const format = detect(head);
              if (!format) continue;
              const m = await parseFile(file);
              const title = m.common.title || entry.name.replace(/\.[^.]+$/, ''),
                artist = m.common.artist || '未知歌手';
              req.user.library.push({
                id: crypto.randomUUID(),
                trackId: keyFor(file),
                hash: '',
                platform: 'local',
                title,
                artist,
                filename: `${artist} - ${title}`,
                album: m.common.album || '',
                duration: m.format.duration || 0,
                file,
                directory: root,
                bytes: fs.statSync(file).size,
                format,
                quality: format,
                added: Date.now(),
                verified: false,
              });
              indexedFiles.add(real);
              added++;
            } catch (error) {
              logger.warn('library.scan.file_failed', { actor: actor(req.user.uid), target: actor(file), error });
            }
          }
        };
        await walk(root);
        const visible = await directories.visible(req.user, req.user.library);
        await restoreLibraryMetadata(req.user, visible, directories);
        const consolidation = mergeLibraryByPath(req.user, visible);
        if (consolidation.merged) logger.info('library.records.consolidated', { actor: actor(req.user.uid), removedRecords: consolidation.merged });
        req.user.scan = { done: true, added, checked, time: Date.now() };
        logger.info('library.scan.completed', { actor: actor(req.user.uid), added, checked });
      } catch (e) {
        req.user.scan = { done: true, error: e.message };
        logger.error('library.scan.failed', { actor: actor(req.user.uid), error: e });
      } finally {
        store.save(req.user);
        scanning.delete(req.user.uid);
      }
    })();
  });
  route('get', '/library/scan', async (req, res) => res.json({ running: scanning.has(req.user.uid), ...req.user.scan }));
  app.use(PREFIX + '/api', router);
  app.use(PREFIX, express.static(path.resolve(__dirname, '../web'), {
    etag: false, cacheControl: false,
    setHeaders(res, file) {
      if (file.endsWith('.woff2')) res.setHeader('Cache-Control', 'private, max-age=86400');
      else if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-store, must-revalidate');
    },
  }));
  app.get('/', (_, res) => res.redirect(PREFIX + '/'));
  app.use((error, req, res, next) => {
    req.logError = error.type === 'entity.parse.failed'
      ? new AppError('请求体不是有效 JSON', 400, 'INVALID_JSON') : error;
    if (res.headersSent) {
      logger.error('response.failed', { error });
      return next(error);
    }
    const status = error instanceof AppError ? error.status
      : ['entity.parse.failed', 'entity.too.large'].includes(error.type) ? error.status : 500;
    res
      .status(status)
      .json({ error: { code: error.code || 'INTERNAL_ERROR', message: status === 500 ? '应用处理失败，请检查服务日志' : error.message } });

  });
  // 歌单同步：把当前版本全部歌单的曲目入队（已有文件会被去重跳过）。
  // 自动调度与手动「立即同步」共用这一份实现，避免两套逻辑走偏。
  const syncing = new Set();
  const runSync = async (user, date = localDate(clock())) => {
    if (syncing.has(user.uid)) throw new AppError('正在同步，请稍候', 409);
    syncing.add(user.uid);
    logger.info('sync.started', { actor: actor(user.uid), platform: user.settings.platform });
    user.lastSync = { date, state: 'running', time: Date.now() };
    store.save(user);
    try {
      const p = user.settings.platform;
      const lists = await catalog.playlists(user, p);
      let added = 0,
        skippedVip = 0,
        skippedUnverified = 0;
      for (const list of lists) {
        const tracks = await catalog.playlistTracks(user, list, true);
        const preflight = await media.preflightDownloads(user, p, tracks, user.settings.quality);
        if (preflight.tracks.length) added += queue.enqueue(user, preflight.tracks, { name: list.name }).added;
        skippedVip += preflight.skippedVip;
        skippedUnverified += preflight.skippedUnverified;
      }
      user.lastSync = { date, state: 'done', added, playlists: lists.length, skippedVip, skippedUnverified, time: Date.now() };
      logger.info('sync.completed', { actor: actor(user.uid), added, playlists: lists.length, skippedVip, skippedUnverified });
      return { added, playlists: lists.length, skippedVip, skippedUnverified };
    } catch (e) {
      user.lastSync = { date, state: 'failed', error: e.message, time: Date.now() };
      logger.error('sync.failed', { actor: actor(user.uid), error: e });
      throw e;
    } finally {
      store.save(user);
      syncing.delete(user.uid);
    }
  };
  const scheduler = setInterval(async () => {
    const now = clock(),
      time = now.toTimeString().slice(0, 5),
      date = localDate(now),
      seconds = secondsOfDay(now);
    for (const user of store.users.values()) {
      // 每天在设定的时间窗口内取一个固定随机时刻；到点才执行，停机错过则启动后当天补一次
      if (isClaimDue(user.settings, { uid: user.uid, date, seconds, claimedDate: user.lastVipClaim?.date }))
        await claimConceptVip(user, date, 'scheduled');
      // 到点之后（而不是只在那一分钟）执行：应用没在那个分钟运行也能当天补上；
      // 同一天只跑一次，改过同步时间会在设置里清掉 lastSync 允许重跑。
      const due = user.settings.syncTime && time >= user.settings.syncTime;
      if (!user.settings.schedule || !due || user.lastSync?.date === date || syncing.has(user.uid)) continue;
      runSync(user, date).catch(() => {});
    }
  }, 30000);
  scheduler.unref();
  // 自动清理重复文件：下载队列排空后、以及启动 60 秒后各跑一次（每用户 10 分钟内最多一次）
  const autoCleanedAt = new Map();
  const autoCleanDuplicates = async (user, reason) => {
    // 默认关闭：删除是不可逆操作，必须由用户显式开启（autoCleanDuplicates === true）才自动执行
    if (user.settings?.autoCleanDuplicates !== true) return;
    // 最近 24 小时有删除失败记录说明环境异常，先不动
    if (user.lastSync?.state === 'running') return;
    if (scanning.has(user.uid)) return; // 正在扫描时不清理，避免扫描把刚删的文件又收回来
    const last = autoCleanedAt.get(user.uid) || 0;
    if (Date.now() - last < 10 * 60e3) return;
    autoCleanedAt.set(user.uid, Date.now());
    try {
      const result = cleanDuplicates(user, directories, [...store.users.values()], store);
      if (result.removed || result.cleaned)
        logger.info('library.duplicates.auto.cleaned', {
          actor: actor(user.uid), reason, removed: result.removed, cleaned: result.cleaned, bytes: result.bytes, failed: result.failed.length,
        });
    } catch (error) {
      logger.warn('library.duplicates.auto.failed', { actor: actor(user.uid), reason, error });
    }
  };
  queue.onDrained = (user) => autoCleanDuplicates(user, 'drained');
  const autoCleanTimer = setTimeout(() => {
    for (const user of store.users.values()) autoCleanDuplicates(user, 'startup');
  }, 60e3);
  autoCleanTimer.unref();
  return {
    app,
    logger,
    store,
    api,
    queue,
    cache,
    catalog,
    directories,
    close: async () => {
      shutting = true;
      clearInterval(scheduler);
      clearTimeout(autoCleanTimer);
      cache.close();
      await queue.close();
      api.close();
      logger.close?.();
    },
  };
}
if (require.main === module) {
  const logger = new Logger({ file: path.join(process.env.TRIM_PKGVAR || path.resolve(__dirname, '../.local/state'), 'app.log') });
  const fatal = (error, origin) => {
    logger.error('process.fatal', { origin, error });
    process.exit(1);
  };
  process.on('uncaughtException', error => fatal(error, 'uncaughtException'));
  process.on('unhandledRejection', error => fatal(error instanceof Error ? error : new Error(String(error)), 'unhandledRejection'));
  logger.info('service.starting', { version: VERSION, node: process.version });
  const runtime = createApp({ logger });
  const socket = process.env.FNOS_NATIVE === '1' ? path.join(process.env.TRIM_APPDEST, 'app.sock') : null;
  let server;
  if (socket) {
    fs.rmSync(socket, { force: true });
    server = runtime.app.listen(socket, () => {
      fs.chmodSync(socket, 0o660);
      logger.info('service.started', { version: VERSION, transport: 'unix' });
    });
  } else {
    server = runtime.app.listen(Number(process.env.PORT || 3004), '127.0.0.1', () =>
      logger.info('service.started', { version: VERSION, transport: 'tcp', port: Number(process.env.PORT || 3004) })
    );
  }
  server.on('error', error => fatal(error, 'listen'));
  let closing = false;
  const stop = async signal => {
    if (closing) return;
    closing = true;
    logger.info('service.stopping', { signal });
    server.close();
    await runtime.close();
    if (socket) fs.rmSync(socket, { force: true });
    logger.info('service.stopped');
    process.exit(0);
  };
  process.on('SIGTERM', () => stop('SIGTERM').catch(error => fatal(error, 'shutdown')));
  process.on('SIGINT', () => stop('SIGINT').catch(error => fatal(error, 'shutdown')));
}
module.exports = { createApp, PREFIX, csrfTokenMatches };
