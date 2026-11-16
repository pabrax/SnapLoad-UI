/**
 * Display formatting for library rows. Free of runtime imports so it can be unit tested with `node --test`.
 */
import type { LibraryTrack } from "@/src/types/api"

export interface TrackRow {
  id: string
  title: string
  artist: string
  duration: string
  coverUrl: string | null
  kept: boolean
  // single-line accessible name: "Title – Artist" (artist omitted when unknown)
  label: string
  // "MP3 · 320 kbps", "FLAC"; null when the codec and format are unknown
  quality: string | null
  // honest note from the API about the real quality, shown as a tooltip
  qualityNote: string | null
}

const UNKNOWN_TITLE = "Sin título"
const UNKNOWN_ARTIST = "Artista desconocido"

// MIME types as the browser's canPlayType expects them (matches the API's stream Content-Type).
const FORMAT_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  ogg: "audio/ogg; codecs=vorbis",
  opus: "audio/ogg; codecs=opus",
  flac: "audio/flac",
  wav: "audio/wav",
}

export function mimeForFormat(format: string | null | undefined): string | null {
  return (format && FORMAT_MIME[format.toLowerCase()]) || null
}

export function formatDuration(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return "–"
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, "0")
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB", "TB"]
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value.toFixed(1)} ${units[unit]}`
}

export function trackRow(track: LibraryTrack): TrackRow {
  const title = track.title || UNKNOWN_TITLE
  const artist = track.artist || UNKNOWN_ARTIST
  return {
    id: track.id,
    title,
    artist,
    duration: formatDuration(track.duration_s),
    coverUrl: track.has_cover ? `/api/library/${track.id}/cover` : null,
    kept: track.kept,
    label: track.artist ? `${title} – ${track.artist}` : title,
    quality: qualityLabel(track),
    qualityNote: track.quality_note || null,
  }
}

const LOSSLESS_CODECS = new Set(["flac", "alac", "wavpack", "tta", "ape"])

/** "MP3 · 320 kbps" for lossy audio, "FLAC" for lossless (its bitrate says nothing about quality). */
export function qualityLabel(track: LibraryTrack): string | null {
  const codec = (track.codec || track.format || "").toLowerCase()
  if (!codec) return null
  const lossless = LOSSLESS_CODECS.has(codec) || codec.startsWith("pcm_")
  const name = (codec.startsWith("pcm_") ? "pcm" : codec).toUpperCase()
  return !lossless && typeof track.bitrate_kbps === "number" ? `${name} · ${track.bitrate_kbps} kbps` : name
}

/** Ids of every track that belongs to a group of possible duplicates. */
export function duplicateIds(groups: LibraryTrack[][]): Set<string> {
  return new Set(groups.flat().map((t) => t.id))
}

export type SortKey = "recent" | "title" | "artist" | "duration"

export interface TrackGroup {
  key: string
  title: string
  subtitle: string
  coverId: string | null
  tracks: LibraryTrack[]
}

const UNKNOWN_ALBUM = "Sin álbum"

/** A-Z, case-insensitive, locale "es". */
function compareNames(a: string, b: string): number {
  return a.localeCompare(b, "es", { sensitivity: "base" })
}

/** Orders by a nullable value with nulls last. */
function compareNullable<T>(a: T | null, b: T | null, compare: (x: T, y: T) => number): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1
  return compare(a, b)
}

function compareBy(key: Exclude<SortKey, "recent">, a: LibraryTrack, b: LibraryTrack): number {
  if (key === "duration") return compareNullable(a.duration_s, b.duration_s, (x, y) => x - y)
  const byKey = compareNullable(a[key], b[key], compareNames)
  return byKey || compareNullable(a.title, b.title, compareNames)
}

/** A sorted copy of the tracks; "recent" keeps the API order (newest first). */
export function sortTracks(tracks: LibraryTrack[], key: SortKey): LibraryTrack[] {
  if (key === "recent") return [...tracks]
  return tracks
    .map((track, index) => ({ track, index }))
    .sort((a, b) => compareBy(key, a.track, b.track) || a.index - b.index)
    .map(({ track }) => track)
}

function songCount(count: number): string {
  return count === 1 ? "1 canción" : `${count} canciones`
}

function groupSubtitle(tracks: LibraryTrack[], by: "album" | "artist"): string {
  if (by === "artist") return songCount(tracks.length)
  const artists = new Set(tracks.map((t) => t.artist))
  const sharedArtist = artists.size === 1 ? tracks[0].artist : null
  return `${sharedArtist || "Varios artistas"} · ${songCount(tracks.length)}`
}

/** Groups tracks by album or artist name (trimmed, case-insensitive); the unknown group goes last. */
export function groupTracks(tracks: LibraryTrack[], by: "album" | "artist"): TrackGroup[] {
  const unknownTitle = by === "album" ? UNKNOWN_ALBUM : UNKNOWN_ARTIST
  const buckets = new Map<string, { title: string; tracks: LibraryTrack[] }>()
  for (const track of tracks) {
    const name = (track[by] ?? "").trim()
    const id = name.toLowerCase()
    const bucket = buckets.get(id) ?? { title: name || unknownTitle, tracks: [] }
    bucket.tracks.push(track)
    buckets.set(id, bucket)
  }
  return [...buckets.entries()]
    .sort(([a, x], [b, y]) => (a === "" ? 1 : b === "" ? -1 : compareNames(x.title, y.title)))
    .map(([id, { title, tracks: members }]) => ({
      key: `${by}:${id}`,
      title,
      subtitle: groupSubtitle(members, by),
      coverId: members.find((t) => t.has_cover)?.id ?? null,
      tracks: members,
    }))
}
