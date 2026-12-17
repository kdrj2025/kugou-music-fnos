'use strict';
const crypto = require('node:crypto');
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;
const LAST_MINUTE = 23 * 60 + 59;
function parseClock(value) {
  const matched = CLOCK.exec(String(value ?? ''));
  return matched ? Number(matched[1]) * 60 + Number(matched[2]) : null;
}
function formatClock(minutes) {
  const clamped = Math.max(0, Math.min(LAST_MINUTE, Math.round(minutes)));
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}
// 旧的单一时间升级为窗口：以原时间为起点，默认 30 分钟；23:59 这类边界向前回退
function windowFromTime(value) {
  const start = parseClock(value);
  if (start === null) return null;
  let from = start,
    to = Math.min(start + 30, LAST_MINUTE);
  if (to <= from) {
    to = LAST_MINUTE;
    from = Math.max(0, to - 30);
  }
  return { conceptVipClaimStart: formatClock(from), conceptVipClaimEnd: formatClock(to) };
}
// 当天窗口（分钟）；格式无效或结束不晚于开始时返回 null，调用方据此视为未配置
function claimWindow(settings) {
  const start = parseClock(settings?.conceptVipClaimStart),
    end = parseClock(settings?.conceptVipClaimEnd);
  if (start === null || end === null || end <= start) return null;
  return { start, end };
}
// 同一用户同一天在窗口内派生固定时刻（秒），保证每 30 秒轮询不会漂移或重复
function claimSlotFor(settings, { uid, date }) {
  const window = claimWindow(settings);
  if (!window) return null;
  const digest = crypto.createHash('sha256').update(`${uid}:${date}:${window.start}:${window.end}`).digest();
  return window.start * 60 + (digest.readUInt32BE(0) % ((window.end - window.start) * 60));
}
function secondsOfDay(now) {
  return now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
}
// 调度判定：未开启、当天已执行、窗口无效或尚未到随机时刻都返回 false
function isClaimDue(settings, { uid, date, seconds, claimedDate } = {}) {
  if (!settings?.conceptVipClaim) return false;
  if (claimedDate === date) return false;
  const slot = claimSlotFor(settings, { uid, date });
  return slot !== null && seconds >= slot;
}
module.exports = { parseClock, formatClock, windowFromTime, claimWindow, claimSlotFor, secondsOfDay, isClaimDue, LAST_MINUTE };
