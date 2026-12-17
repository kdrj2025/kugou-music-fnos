'use strict';
const crypto = require('node:crypto');
const QRCode = require('qrcode');
const { actor } = require('./logger.cjs');
const { AppError, message, cookies } = require('./common.cjs');
class Auth {
  constructor(store, api, logger) {
    this.logger = logger;
    this.store = store;
    this.api = api;
    this.sessions = new Map();
    this.limits = new Map();
  }
  limit(user, key, delay) {
    const id = `${user.uid}:${key}`,
      last = this.limits.get(id) || 0;
    if (Date.now() - last < delay) throw new AppError('操作频繁，请稍后再试', 429);
    this.limits.set(id, Date.now());
  }
  async qr(user, platform, method) {
    this.limit(user, 'qr', 1500);
    for (const [id, s] of this.sessions) if (s.expires < Date.now() || s.uid === user.uid) this.sessions.delete(id);
    let params, image;
    if (method === 'kugou') {
      const b = await this.api.call(user, platform, 'login_qr_key');
      if (!b.data?.qrcode) throw new AppError(message(b), 502);
      params = { key: b.data.qrcode };
      const c = await this.api.call(user, platform, 'login_qr_create', { ...params, qrimg: true });
      image = c.data?.base64;
    } else if (method === 'qq') {
      const b = await this.api.call(user, platform, 'login_qq_qr_create');
      params = b;
      image = 'data:image/png;base64,' + b.qrcode;
    } else if (method === 'wechat') {
      const b = await this.api.call(user, platform, 'login_wx_create');
      if (!b.uuid) throw new AppError(message(b), 502);
      params = { uuid: b.uuid };
      image = b.qrcode?.qrcodebase64
        ? `data:image/png;base64,${b.qrcode.qrcodebase64}`
        : await QRCode.toDataURL(b.qrcode?.qrcodeurl || `https://open.weixin.qq.com/connect/confirm?uuid=${b.uuid}`);
    } else throw new AppError('扫码方式无效');
    if (!image?.startsWith('data:image/')) throw new AppError('二维码生成失败', 502);
    const id = crypto.randomUUID();
    this.sessions.set(id, { uid: user.uid, platform, method, params, expires: Date.now() + 180000, last: 0 });
    return { id, image, expires: Date.now() + 180000 };
  }
  async check(user, id) {
    const s = this.sessions.get(id);
    if (!s || s.uid !== user.uid) throw new AppError('二维码已失效，请刷新', 410);
    if (s.expires < Date.now()) return { state: 'expired', message: '二维码已过期' };
    if (Date.now() - s.last < 1800) throw new AppError('请稍后查询', 429);
    s.last = Date.now();
    const generation = this.api.device(user, s.platform).generation;
    let b,
      state = 'waiting';
    if (s.method === 'kugou') {
      b = await this.api.call(user, s.platform, 'login_qr_check', s.params);
      const code = Number(b.data?.status);
      state = code === 4 ? 'success' : code === 2 ? 'scanned' : code === 0 ? 'expired' : 'waiting';
    }
    if (s.method === 'qq') {
      b = await this.api.call(user, s.platform, 'login_qq_qr_check', s.params, { cookie: cookies(s.params.cookie) });
      state = b.status === 1 ? 'success' : String(b.status) === '67' ? 'scanned' : String(b.status) === '65' ? 'expired' : 'waiting';
    }
    if (s.method === 'wechat') {
      b = await this.api.call(user, s.platform, 'login_wx_check', s.params);
      const raw = typeof b === 'string' ? b : JSON.stringify(b);
      const code = b.wx_code || b.code || raw.match(/wx_code\s*=\s*['"]([^'"]+)/)?.[1];
      if (code) {
        b = await this.api.call(user, s.platform, 'login_openplat', { code });
        state = 'success';
      } else if (/402|403|405/.test(String(b.wx_errcode || raw))) state = 'expired';
      else if (/404/.test(String(b.wx_errcode || raw))) state = 'scanned';
    }
    if (state === 'success') {
      await this.complete(user, s.platform, b, generation);
      this.sessions.delete(id);
    }
    return { state, message: { success: '登录成功', scanned: '已扫码，请在手机上确认', expired: '二维码过期，请刷新', waiting: '等待扫码' }[state] };
  }
  async complete(user, platform, b, expectedGeneration) {
    if ((b.status !== undefined && b.status !== 1) || b.error_code) throw new AppError(message(b), 401, 'LOGIN_FAILED');
    const data = b.data || {},
      existing = this.store.account(user, platform);
    if (expectedGeneration && (!existing || existing.generation !== expectedGeneration))
      throw new AppError('账号已退出或已切换，请重新登录', 401, 'ACCOUNT_CHANGED');
    const a = this.api.device(user, platform);
    if (expectedGeneration && a.generation !== expectedGeneration)
      throw new AppError('账号已退出或已切换，请重新登录', 401, 'ACCOUNT_CHANGED');
    for (const k of ['token', 'userid', 'auth', 't1', 'vip_token', 'vip_type']) if (data[k] !== undefined) a.cookie[k] = String(data[k]);
    if (!a.cookie.token || !a.cookie.userid) throw new AppError('未取得登录凭证，请重新登录', 401);
    a.nickname = data.nickname || data.nick_name || a.nickname;
    a.avatar = data.pic || data.avatar || a.avatar;
    this.store.saveAccount(user, platform, a);
    try {
      await this.profile(user, platform);
    } catch {}
    this.logger?.info('auth.completed', { actor: actor(user.uid), platform });
    return this.store.publicAccount(user, platform);
  }
  async login(user, platform, method, inputs) {
    this.limit(user, 'login', 2000);
    const map = {
      sms: ['login_cellphone', ['mobile', 'code', 'userid']],
      password: ['login', ['username', 'password']],
      wechatCode: ['login_openplat', ['code']],
      qqToken: ['login_qq', ['openid', 'access_token']],
      token: ['login_token', ['userid', 'token']],
    };
    const def = map[method];
    if (!def) throw new AppError('无效的登录方式');
    const params = {};
    for (const k of def[1]) if (inputs[k]) params[k] = String(inputs[k]).slice(0, 4096);
    if (!Object.keys(params).length) throw new AppError('请填写登录信息');
    const generation = this.api.device(user, platform).generation;
    const b = await this.api.call(user, platform, def[0], params);
    return this.complete(user, platform, b, generation);
  }
  async sms(user, platform, mobile) {
    if (!/^1\d{10}$/.test(mobile)) throw new AppError('请输入有效的手机号');
    this.limit(user, 'sms', 60000);
    const b = await this.api.call(user, platform, 'captcha_sent', { mobile });
    if (b.status !== 1 || b.error_code) throw new AppError(message(b), 502);
    return { sent: true };
  }
  async profile(user, platform) {
    this.api.requireLogin(user, platform);
    const b = await this.api.call(user, platform, 'user_detail');
    if (b.status === 0 || b.error_code) throw new AppError(message(b), 401, 'LOGIN_EXPIRED');
    const d = b.data || b;
    const a = this.api.device(user, platform);
    a.nickname = d.nickname || d.nick_name || a.nickname;
    a.avatar = d.pic || d.avatar || a.avatar;
    this.store.saveAccount(user, platform, a);
    return d;
  }
  async membership(user, platform, refresh = false) {
    this.api.requireLogin(user, platform);
    const account = this.api.device(user, platform);
    // 记录进入时的账号标识：上游返回后若账号已退出/切换，下面的写回必须放弃，否则会把旧账号的
    // 会员缓存（甚至整个账号对象）带回新账号。
    const generation = this.store.account(user, platform)?.generation;
    const age = Date.now() - (account.membershipTime || 0);
    // 到期时间缺失才补查上游；加 10 分钟节流，避免会员状态轮询每次请求都多打一次接口
    const probeAge = Date.now() - (account.expiryProbeAt || 0);
    const needsStandardExpiryRefresh =
      platform === 'standard' && account.membership?.source === '酷狗音乐用户资料' && !account.membership.expires && probeAge > 10 * 60e3;
    if (!refresh && !needsStandardExpiryRefresh && account.membership && age >= 0 && age < 60 * 60e3) return account.membership;
    let profile = {},
      detail = null;
    try {
      if (platform === 'lite') {
        const b = await this.api.call(user, platform, 'user_vip_detail');
        // 上游可能把 status / error_code 返回成字符串，直接判真值会把 "0" 当成错误
        const status = Number(b?.status ?? 1),
          code = Number(b?.error_code ?? 0);
        if (status === 0 || code !== 0) throw new AppError(message(b), 502, 'MEMBERSHIP_UNAVAILABLE');
        detail = b?.data ?? null;
      } else {
        profile = await this.profile(user, platform);
        // /user/detail reports VIP flags, but commonly omits package expiration.
        // Query the standard music business separately; a failure here must not
        // hide the membership status already confirmed by the profile response.
        try {
          const b = await this.api.call(user, platform, 'user_vip_detail', { busi_type: 'music' });
          const status = Number(b?.status ?? 1),
            code = Number(b?.error_code ?? 0);
          if (status === 0 || code !== 0) throw new AppError(message(b), 502, 'MEMBERSHIP_DETAIL_UNAVAILABLE');
          detail = b?.data ?? null;
        } catch (error) {
          // 账号已退出/切换时不能降级成「明细查询失败」：继续往下会重建并写回旧对象，
          // 等于把已退出的账号复活，还会把旧账号的会员缓存带到下一个登录的账号。
          if (error?.code === 'ACCOUNT_CHANGED' || error?.code === 'LOGIN_REQUIRED') throw error;
          this.logger?.warn('membership.detail.failed', { actor: actor(user.uid), platform, error });
        }
      }
    } catch (error) {
      // 账号已退出/切换：既不能写回，也不能拿旧账号的缓存冒充当前状态，鉴权类错误一律原样抛出
      if (error?.code === 'ACCOUNT_CHANGED' || error?.code === 'LOGIN_REQUIRED') throw error;
      this.logger?.warn('membership.query.failed', { actor: actor(user.uid), platform, error });
      // 探测失败也落一次时间戳，避免到期时间缺失的账号在每个请求里反复重试上游；
      // 账号已被退出/切换时不写入（否则等于复活旧账号），此时错误本身会照常抛出。
      if (platform === 'standard' && generation) {
        const probe = this.store.account(user, platform);
        if (probe && probe.generation === generation) {
          probe.expiryProbeAt = Date.now();
          this.store.saveAccount(user, platform, probe);
        }
      }
      // 查询失败时退回上一次可确认的结果，避免会员状态从「有效」直接跳成「未知」
      const cached = account.membership;
      if (cached?.available === true) return { ...cached, stale: true, message: `${cached.message}（本次查询失败，沿用上次结果）` };
      throw error instanceof AppError ? error : new AppError(message(error) || '会员状态查询失败', 502, 'MEMBERSHIP_UNAVAILABLE');
    }
    const result = require('./membership.cjs').normalizeMembership(platform, profile, detail);
    // 无法确认会员状态时记录响应结构（不含任何凭证），便于排查上游字段变化
    if (result.available !== true)
      this.logger?.warn('membership.unknown', {
        actor: actor(user.uid),
        platform,
        dataKeys: detail && typeof detail === 'object' ? Object.keys(detail).slice(0, 12) : [],
        busiCount: Array.isArray(detail?.busi_vip) ? detail.busi_vip.length : null,
        busiTypes: Array.isArray(detail?.busi_vip) ? [...new Set(detail.busi_vip.map((x) => String(x?.busi_type ?? '')))].slice(0, 8) : [],
      });
    else if (platform === 'standard' && result.active === true && !result.expires)
      this.logger?.warn('membership.expiry.missing', {
        actor: actor(user.uid),
        platform,
        profileKeys: Object.keys(profile || {}).slice(0, 20),
        detailKeys: detail && typeof detail === 'object' ? Object.keys(detail).slice(0, 20) : [],
        productKeys: Array.isArray(detail?.busi_vip) && detail.busi_vip[0] && typeof detail.busi_vip[0] === 'object'
          ? Object.keys(detail.busi_vip[0]).slice(0, 20)
          : [],
      });
    // 写回前复核账号身份，且不再调用 api.device()：账号已退出时 device() 会重新建号并落盘，
    // 等于把已退出的账号复活。历史账号可能没有 generation，此时跳过复核。
    const fresh = this.store.account(user, platform);
    if (!fresh || (generation && fresh.generation !== generation)) throw new AppError('账号已退出或已切换，请重新登录', 401, 'ACCOUNT_CHANGED');
    // 本次确实向上游补查过到期时间，记录时间戳供下次节流判断
    if (platform === 'standard') fresh.expiryProbeAt = Date.now();
    // 只缓存可确认的结果：未知状态不落盘，避免一次上游异常被锁住一小时
    if (result.available === true) {
      fresh.membership = result;
      fresh.membershipTime = Date.now();
      this.store.saveAccount(user, platform, fresh);
    }
    return result;
  }
}
module.exports = { Auth };
