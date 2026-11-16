/**
 * Matches a produced file name against library tracks. Free of runtime imports so it can be unit tested with `node --test`.
 */
import type { LibraryTrack } from "@/src/types/api"

/** File name without directories or extension: "/data/Artist - Song.mp3" -> "Artist - Song". */
export function fileStem(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? ""
  return base.replace(/\.[^.]*$/, "").trim()
}

const normalize = (text: string) => text.toLowerCase().trim().replace(/\s+/g, " ")

function trackNames(track: LibraryTrack): string[] {
  const title = normalize(track.title ?? "")
  if (!title) return []
  return track.artist ? [`${normalize(track.artist)} - ${title}`, title] : [title]
}

/** The track whose "artist - title" or title equals the file stem; null unless exactly one does. */
export function matchLibraryTrack(fileName: string, tracks: LibraryTrack[]): LibraryTrack | null {
  const stem = normalize(fileStem(fileName))
  if (!stem) return null
  const matches = tracks.filter((track) => trackNames(track).includes(stem))
  return matches.length === 1 ? matches[0] : null
}

/** Like matchLibraryTrack, but null when the page holds only part of the candidates (total > tracks.length). */
export function matchWithinPage(fileName: string, tracks: LibraryTrack[], total: number): LibraryTrack | null {
  return total > tracks.length ? null : matchLibraryTrack(fileName, tracks)
}
