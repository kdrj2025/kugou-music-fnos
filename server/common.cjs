'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
class AppError extends Error {
  constructor(message, status = 400, code = 'REQUEST_FAILED') {
    super(message);
    this.status = status;
    this.code = code;
  }
}
function atomicWrite(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = `${file}.${crypto.randomUUID()}.tmp`;
  const fd = fs.openSync(temp, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, data);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(temp, file);
}
const keyFor = (value) => crypto.createHash('sha256').update(String(value)).digest('hex').slice(0, 32);
function safeName(value) {
  const chars = Array.from(
    String(value || '未命名')
      .replace(/[\x00-\x1f/\\:*?"<>|]/g, '_')
      .replace(/^\.+$/, '_')
      .trim()
      .normalize('NFC')
  );
  while (Buffer.byteLength(chars.join(''), 'utf8') > 180) chars.pop();
  return chars.join('') || '未命名';
}
function within(root, file) {
  const relative = path.relative(root, file);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}
function realWithin(root, file) {
  const base = fs.realpathSync(root),
    real = fs.realpathSync(file);
  if (!within(base, real)) throw new AppError('文件不在授权目录内', 403, 'PATH_FORBIDDEN');
  return real;
}
function message(error) {
  const b = error?.body || error;
  const text = typeof b?.msg === 'string' ? b.msg : typeof b?.message === 'string' ? b.message : '';
  return text.slice(0, 180) || `酷狗接口暂不可用${b?.error_code ? '（' + b.error_code + '）' : ''}`;
}
function cookies(text) {
  return Object.fromEntries(
    String(text || '')
      .split(';')
      .map((x) => {
        const i = x.indexOf('=');
        return i > 0 ? [x.slice(0, i).trim(), x.slice(i + 1).trim()] : null;
      })
      .filter(Boolean)
  );
}
// 上游时长格式不统一：秒、毫秒、字符串数字、甚至 "03:43"，这里统一折算成整数秒。
function durationSeconds(value) {
  if (typeof value === 'string') {
    const text = value.trim();
    const clock = text.match(/^(\d{1,3}):(\d{1,2})(?::(\d{1,2}))?$/);
    if (clock)
      return clock[3]
        ? Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3])
        : Number(clock[1]) * 60 + Number(clock[2]);
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  // 大于 10000 基本只有毫秒这一种可能（2.7 小时以上的单曲极少）
  return Math.round(n > 10000 ? n / 1000 : n);
}
// 每日推荐等接口会把时长放在 base/song/audio_info/file 等不同层级，逐个层级找第一个有效值。
function trackDuration(song) {
  const layers = [song, song.base, song.song, song.song_info, song.audio_info, song.audio, song.file].filter(
    (layer) => layer && typeof layer === 'object' && !Array.isArray(layer)
  );
  const keys = [
    'timelen',
    'timelength',
    'timeLength',
    'TimeLength',
    'duration',
    'Duration',
    'interval',
    'song_timelen',
    'audio_length',
    'duration_128',
    'duration_320',
    'duration_flac',
    'total_time',
    'length',
  ];
  for (const layer of layers) for (const key of keys) {
    const seconds = durationSeconds(layer[key]);
    if (seconds > 0) return seconds;
  }
  return 0;
}
// 歌曲自带的 MV：搜索与歌单接口给 MvHash / mvdata，新歌速递给 video_hash
function mvHashOf(song) {
  const raw = String(song.MvHash || song.mvhash || song.video_hash || song.mvdata?.[0]?.hash || '').toUpperCase();
  return /^[A-F0-9]{32}$/.test(raw) && !/^0+$/.test(raw) ? raw : '';
}
function normalizeTrack(song, index = 0) {
  const audio = song.audio_info || {},
    base = song.base || {};
  const raw = String(
    song.filename ||
      song.FileName ||
      song.fileName ||
      song.name ||
      song.songname ||
      base.songname ||
      song.SongName ||
      audio.audio_name ||
      '未命名歌曲'
  )
    .replace(/<[^>]+>/g, '')
    .replace(/\.(mp3|flac|ogg|kgm|kgg|vpr)$/i, '');
  const hash = String(
    song.hash || song.FileHash || song.filehash || audio.hash || audio.hash_128 || song.deprecated?.hash || base.hash || ''
  ).toUpperCase();
  const singer =
    song.singername ||
    song.SingerName ||
    song.author_name ||
    base.author_name ||
    (Array.isArray(song.authors) ? song.authors.map((a) => a.author_name).join('、') : '') ||
    (raw.includes(' - ') ? raw.split(' - ')[0] : '未知歌手');
  const duration = trackDuration(song);
  return {
    id: hash || keyFor(raw),
    hash,
    index: index + 1,
    title: String(song.SongName || song.songname || base.songname || (raw.includes(' - ') ? raw.split(' - ').slice(1).join(' - ') : raw)).replace(
      /<[^>]+>/g,
      ''
    ),
    artist: String(singer).replace(/<[^>]+>/g, ''),
    filename: raw,
    album: String(song.album_name || song.AlbumName || song.albumname || song.album_info?.album_name || ''),
    album_id: String(song.album_id || song.AlbumID || song.albumid || audio.album_id || 0),
    album_audio_id: Number(
      song.album_audio_id || song.AlbumAudioID || song.mixsongid || song.mixSongID || song.MixSongID || audio.album_audio_id || 0
    ),
    duration,
    mvHash: mvHashOf(song),
    cover: String(
      song.img || song.imgurl || song.Image || song.cover || song.album_info?.sizable_cover || song.trans_param?.union_cover || ''
    ).replace('{size}', '400'),
    // 歌单接口会带 fileid（歌单内的条目编号），移出歌单时按它定位
    ...(song.fileid || song.FileID || song.file_id ? { fileid: Number(song.fileid || song.FileID || song.file_id) } : {}),
  };
}
module.exports = { AppError, atomicWrite, keyFor, safeName, within, realWithin, message, cookies, normalizeTrack, trackDuration };
