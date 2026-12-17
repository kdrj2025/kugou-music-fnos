'use strict';
const { fork } = require('node:child_process');
const path = require('node:path');
const crypto = require('node:crypto');
const { actor, secretsFrom } = require('./logger.cjs');
const { AppError, message, cookies } = require('./common.cjs');
const { calculateMid } = require(path.join(process.env.KUGOU_SOURCE_ROOT || path.resolve(__dirname, 'vendor/kugou'), 'util/util'));
class ApiClient {
  constructor(store, logger, options = {}) {
    this.logger = logger;
    this.store = store;
    this.forkWorker = options.fork || fork;
    this.workers = new Map();
    this.pending = new Map();
    this.stopping = false;
  }
  worker(platform) {
    if (!['standard', 'lite'].includes(platform)) throw new AppError('请选择有效的酷狗版本');
    if (this.workers.has(platform)) return this.workers.get(platform);
    const worker = this.forkWorker(path.join(__dirname, 'api-worker.cjs'), [], {
      env: { ...process.env, platform: platform === 'lite' ? 'lite' : '', NODE_OPTIONS: '' },
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
    });
    // Third-party stderr can contain credentials. Report its occurrence only;
    // structured IPC failures below carry the safe error message and API name.
    worker.stderr.on('data', data => this.logger?.warn('upstream.worker.stderr', { platform, bytes: data.length }));
    worker.on('error', error => this.logger?.error('upstream.worker.error', { platform, error }));
    this.workers.set(platform, worker);
    worker.on('message', (m) => {
      if (m.ready) return;
      const job = this.pending.get(m.id);
      if (!job) return;
      clearTimeout(job.timer);
      this.pending.delete(m.id);
      m.ok ? job.resolve(m.result) : job.reject(new AppError(message(m.error), 502, m.error.ssaCode ? 'VERIFICATION_REQUIRED' : 'UPSTREAM_ERROR'));
    });
    worker.on('exit', (exitCode, signal) => {
      if (!this.stopping) this.logger?.error('upstream.worker.exited', { platform, exitCode, signal });
      this.workers.delete(platform);
      for (const [id, p] of this.pending) {
        if (p.platform === platform) {
          clearTimeout(p.timer);
          this.pending.delete(id);
          p.reject(new AppError('接口进程重启，请重试', 503));
        }
      }
    });
    return worker;
  }
  device(user, platform) {
    let a = this.store.account(user, platform);
    if (!a) {
      const guid = crypto.randomUUID();
      a = {
        generation: crypto.randomUUID(),
        cookie: {
          KUGOU_API_GUID: guid,
          KUGOU_API_MID: String(calculateMid(guid)),
          KUGOU_API_DEV: crypto.randomBytes(5).toString('hex').toUpperCase(),
          KUGOU_API_MAC: '02:00:00:00:00:00',
          KUGOU_API_PLATFORM: platform === 'lite' ? 'lite' : '',
          KUGOU_API_WEBGL: crypto.randomBytes(16).toString('hex'),
          dfid: '-',
        },
      };
      this.store.saveAccount(user, platform, a);
    } else if (!a.generation) {
      a.generation = crypto.randomUUID();
      this.store.saveAccount(user, platform, a);
    }
    return a;
  }
  async call(user, platform, method, params = {}, options = {}) {
    const a = this.device(user, platform),
      generation = a.generation,
      worker = this.worker(platform),
      id = crypto.randomUUID();
    const cookie = { ...a.cookie, ...options.cookie };
    const started = performance.now();
    const result = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new AppError('酷狗接口请求超时，请重试', 504));
      }, 50000);
      this.pending.set(id, { resolve, reject, timer, platform });
      worker.send({ id, method, params: { ...params, cookie } }, (e) => {
        if (e) {
          clearTimeout(timer);
          this.pending.delete(id);
          reject(e);
        }
      });
    }).catch(error => {
      this.logger?.error('upstream.failed', { actor: actor(user.uid), platform, upstreamMethod: method,
        durationMs: Math.round(performance.now() - started), error,
        secrets: [...secretsFrom(params), ...Object.values(cookie).map(String)] });
      throw error;
    });
    const current = this.store.account(user, platform);
    if (!current || current.generation !== generation) {
      throw new AppError('账号已退出或已切换，请重新登录后重试', 401, 'ACCOUNT_CHANGED');
    }
    if (!options.skipCookies) {
      for (const text of result.cookie || []) Object.assign(current.cookie, cookies(String(text).split(';')[0]));
      this.store.saveAccount(user, platform, current);
    }
    return result.body;
  }
  requireLogin(user, platform) {
    if (!this.store.publicAccount(user, platform).loggedIn) throw new AppError('请先登录当前酷狗版本', 401, 'LOGIN_REQUIRED');
  }
  close() {
    this.stopping = true;
    for (const w of this.workers.values()) w.kill();
  }
}
module.exports = { ApiClient };
