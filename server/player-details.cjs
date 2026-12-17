'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { AppError } = require('./common.cjs');
const { resolveLibraryRecord } = require('./library.cjs');
class PlayerDetails {
  constructor(store, api, directories, cache) {
    Object.assign(this, { store, api, directories, cache });
  }
  track(user, id, local) {
    const track = local ? resolveLibraryRecord(user, id) : this.store.track(user, id);
    if (!track) throw new AppError('歌曲不存在', 404);
    return track;
  }
  async sidecar(user, track, local, ext, limit) {
    const item = local ? track : this.cache.localTrack(user, track);
    if (!item) return null;
    await this.directories.authorize(user, item.file);
    const name = item.file.replace(/\.[^.]+$/, ext);
    try {
      const file = await this.directories.authorize(user, name);
      const stat = fs.statSync(file);
      if (!stat.isFile() || stat.size > limit) return null;
      return file;
    } catch { return null; }
  }
  async details(user, id, local, platform, words = false, coverOnly = false) {
    const track = this.track(user, id, local);
    const result = { cover: /^https?:\/\//.test(track.cover || '') ? track.cover : '', lyrics: '', lyricsStatus: '暂无歌词' };
    const jpg = await this.sidecar(user, track, local, '.jpg', 5e6);
    if (jpg) result.cover = `/app/kugou-music/api/player/${encodeURIComponent(id)}/cover?local=${local ? '1' : '0'}&platform=${platform}`;
    if (coverOnly) return { cover: result.cover };
    const lrc = await this.sidecar(user, track, local, '.lrc', 1024 ** 2);
    if (lrc) {
      result.lyrics = fs.readFileSync(lrc, 'utf8').replace(/^\uFEFF/, '');
      result.lyricsStatus = '本地歌词';
      if (!words) return result;
    }
    if (words) {
      const krc = await this.sidecar(user, track, local, '.krc', 1024 ** 2);
      if (krc) {
        const content = fs.readFileSync(krc, 'utf8').replace(/^\uFEFF/, '');
        if (/^\[\d+,\d+\]<\d+,\d+,\d+>/m.test(content)) {
          result.wordLyrics = content;
          if (!result.lyrics) result.lyrics = content;
          result.lyricsStatus = '本地逐字歌词';
          return result;
        }
      }
    }
    if (!track.hash && !track.album_audio_id) return result;
    try {
      const found = await this.api.call(user, platform, 'search_lyric', {
        hash: track.hash, album_audio_id: track.album_audio_id,
        keywords: track.filename || `${track.artist} - ${track.title}`, duration: Math.round((track.duration || 0) * 1000),
      });
      const candidate = found.candidates?.[0] || found.data?.candidates?.[0];
      if (!candidate) return result;
      if (words) {
        try {
          const timed = await this.api.call(user, platform, 'lyric', { id: candidate.id, accesskey: candidate.accesskey, fmt: 'krc', decode: true });
          const content = timed.decodeContent;
          if (typeof content === 'string' && content.length <= 1024 ** 2 && /^\[\d+,\d+\]<\d+,\d+,\d+>/m.test(content)) {
            result.wordLyrics = content;
            if (!result.lyrics) result.lyrics = content;
            result.lyricsStatus = '在线逐字歌词';
            return result;
          }
        } catch { /* Keep local LRC or fall back to the upstream line lyrics. */ }
      }
      if (result.lyrics) return result;
      const lyric = await this.api.call(user, platform, 'lyric', { id: candidate.id, accesskey: candidate.accesskey, fmt: 'lrc', decode: true });
      if (typeof lyric.decodeContent === 'string' && lyric.decodeContent.length <= 1024 ** 2) {
        result.lyrics = lyric.decodeContent;
        result.lyricsStatus = '在线歌词';
      }
    } catch { if (!result.lyrics) result.lyricsStatus = '歌词暂不可用，可切歌后重试'; }
    return result;
  }
}
module.exports = { PlayerDetails };
