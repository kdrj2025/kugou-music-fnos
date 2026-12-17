'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { dayKey, days } = require('./log-files.cjs');
const { AsyncLocalStorage } = require('node:async_hooks');
const sensitive = /password|passwd|pwd|token|cookie|authorization|secret|csrf|captcha|openid|username|mobile|phone|^code$|^auth$|^t1$|^key$/i;

function secretsFrom(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 5) return [];
  return Object.entries(value).flatMap(([key, item]) => sensitive.test(key)
    ? typeof item === 'object' ? secretsFrom(item, depth + 1) : [String(item ?? '')]
    : secretsFrom(item, depth + 1)).filter(x => x.length >= 4);
}
function redact(text, secrets = []) {
  let result = String(text ?? '');
  for (const secret of [...new Set(secrets)].sort((a, b) => b.length - a.length)) {
    if (secret.length >= 4) result = result.split(secret).join('[REDACTED]');
  }
  return result
    .replace(/https?:\/\/[^\s"'<>]+/gi, '[URL]')
    .replace(/\b(Bearer|Basic)\s+[^\s,;"']+/gi, '$1 [REDACTED]')
    .replace(/((?:password|passwd|pwd|[\w-]*token|cookie|authorization|secret|csrf|captcha|openid|username|mobile|phone|code|auth|t1|key)["']?\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s,;}&]+)/gi, '$1[REDACTED]')
    .replace(/\b1[3-9]\d{9}\b/g, '[PHONE]')
    .slice(0, 16000);
}
function clean(value, secrets, depth = 0) {
  if (value instanceof Error) {
    const result = { name: value.name, errorCode: value.code, message: value.message, stack: value.stack };
    if (value.cause && depth < 4) result.cause = clean(value.cause, secrets, depth + 1);
    return clean(result, secrets, depth + 1);
  }
  if (typeof value === 'string') return redact(value, secrets);
  if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (depth > 5) return '[TRUNCATED]';
  if (Array.isArray(value)) return value.slice(0, 50).map(x => clean(x, secrets, depth + 1));
  if (typeof value === 'object') return Object.fromEntries(Object.entries(value).slice(0, 50)
    .filter(([key]) => !['body', 'headers', 'query', 'params', 'response', 'request', 'config', 'secrets'].includes(key))
    .map(([key, item]) => [key, sensitive.test(key) ? '[REDACTED]' : clean(item, secrets, depth + 1)]));
  return String(value);
}
const actor = uid => crypto.createHash('sha256').update(String(uid)).digest('hex').slice(0, 16);
class Logger {
  constructor({ file, directory, sink, now = () => new Date(), setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
    this.directory = directory || (file && path.join(path.dirname(file), 'logs'));
    this.sink = sink;
    this.now = now;
    this.setTimer = setTimer;
    this.clearTimer = clearTimer;
    this.context = new AsyncLocalStorage();
    this.warned = false;
    if (this.directory && !sink) { this.rotate(); this.schedule(); }
  }
  failure() {
    if (!this.warned) { this.warned = true; process.stderr.write('Application log write failed; check disk space and permissions.\n'); }
  }
  rotate() {
    try {
      const now = this.now(), keep = days(now);
      fs.mkdirSync(this.directory, { recursive: true, mode: 0o700 });
      for (const entry of fs.readdirSync(this.directory, { withFileTypes: true })) {
        if (/^\d{4}-\d{2}-\d{2}\.jsonl$/.test(entry.name) && !keep.includes(entry.name.slice(0, 10)) && entry.isFile())
          fs.unlinkSync(path.join(this.directory, entry.name));
      }
      this.day = dayKey(now);
      const fd = fs.openSync(path.join(this.directory, `${this.day}.jsonl`), fs.constants.O_APPEND | fs.constants.O_CREAT | fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW, 0o600);
      fs.closeSync(fd);
    } catch { this.failure(); }
  }
  schedule() {
    const now = this.now(), midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    this.timer = this.setTimer(() => { this.rotate(); this.schedule(); }, Math.max(1, midnight - now));
    this.timer?.unref?.();
  }
  close() { if (this.timer) this.clearTimer(this.timer); this.timer = null; }
  run(context, fn) { return this.context.run(context, fn); }
  write(level, event, details = {}) {
    try {
      const context = this.context.getStore() || {};
      const secrets = [...(context.secrets || []), ...(details.secrets || [])];
      const record = { time: this.now().toISOString(), level, event, pid: process.pid,
        ...clean(context, secrets), ...clean(details, secrets) };
      const line = JSON.stringify(record) + '\n';
      if (this.sink) return this.sink(line);
      if (!this.directory) return;
      if (this.day !== dayKey(this.now())) this.rotate();
      const fd = fs.openSync(path.join(this.directory, `${this.day}.jsonl`), fs.constants.O_APPEND | fs.constants.O_CREAT | fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW, 0o600);
      try { fs.writeSync(fd, line); } finally { fs.closeSync(fd); }
    } catch {
      this.failure();
    }
  }
  info(event, details) { this.write('info', event, details); }
  warn(event, details) { this.write('warn', event, details); }
  error(event, details) { this.write('error', event, details); }
}
module.exports = { Logger, actor, redact, secretsFrom };
