'use strict';
const normalized = (value) => String(value || '').normalize('NFKC').toLocaleLowerCase().replace(/[\s·•]/g, '');
const metadataKey = (track) => `${normalized(track.title)}\n${normalized(track.artist)}`;
function libraryFinder(library) {
  const hashes = new Map();
  for (const track of library) {
    if (!track.hash) continue;
    const hash = String(track.hash).toUpperCase();
    if (!hashes.has(hash)) hashes.set(hash, []);
    hashes.get(hash).push(track);
  }
  const metadata = new Map();
  for (const track of library) {
    const key = metadataKey(track);
    if (!metadata.has(key)) metadata.set(key, []);
    metadata.get(key).push(track);
  }
  return (track, usable = () => true) => {
    const exact = track.hash && hashes.get(String(track.hash).toUpperCase())?.find(usable);
    if (exact) return exact;
    if (!normalized(track.title) || !normalized(track.artist) || track.artist === '未知歌手') return null;
    return (metadata.get(metadataKey(track)) || []).find((local) => {
      if (!usable(local)) return false;
      // Kugou can return different hashes for the same song across encodings.
      // Tags plus duration still match it; differing album tags stay separate.
      if (local.album && track.album && normalized(local.album) !== normalized(track.album)) return false;
      if (local.duration && track.duration) return Math.abs(local.duration - track.duration) <= 3;
      return !!local.album && !!track.album && normalized(local.album) === normalized(track.album);
    }) || null;
  };
}
function libraryMatcher(library) {
  const find = libraryFinder(library);
  return (track) => !!find(track);
}
function savedPlaylistCount(tracks, library) {
  const matches = libraryMatcher(library);
  // Count playlist entries; multiple library copies still match each entry once.
  return tracks.filter(matches).length;
}

module.exports = { libraryFinder, libraryMatcher, savedPlaylistCount };
