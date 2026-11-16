/**
 * State rules behind the library toolbar. Free of React so it can be unit tested with `node --test`.
 */
// @ts-expect-error TS5097: node --test resolves .ts only with the extension
import { formatBytes, groupTracks, sortTracks } from "./library-view.ts"
import type { SortKey } from "./library-view.ts"
import type { LibraryTrack } from "@/src/types/api"

export type LibraryView = "songs" | "albums" | "artists"

export interface GroupFilter {
  by: "album" | "artist"
  key: string
}

// Album and artist views need every track loaded; past this many they show a partial view.
export const GROUP_VIEW_CAP = 1000

export function summaryLabel(total: number, keptBytes: number): string {
  const count = `${total} ${total === 1 ? "canción" : "canciones"}`
  return keptBytes > 0 ? `${count} · ${formatBytes(keptBytes)} conservadas` : count
}

/** The tracks of the filtered group (all when there is no filter), sorted. */
export function visibleTracks(tracks: LibraryTrack[], sort: SortKey, groupFilter: GroupFilter | null): LibraryTrack[] {
  const scoped = groupFilter ? (groupTracks(tracks, groupFilter.by).find((g) => g.key === groupFilter.key)?.tracks ?? []) : tracks
  return sortTracks(scoped, sort)
}

function autoLoadTarget(total: number): number {
  return Math.min(total, GROUP_VIEW_CAP)
}

export function shouldAutoLoad(view: LibraryView, loaded: number, total: number): boolean {
  return view !== "songs" && loaded < autoLoadTarget(total)
}

export function loadProgressLabel(loaded: number, total: number): string | null {
  if (loaded < autoLoadTarget(total)) return `Cargando ${loaded} de ${autoLoadTarget(total)}…`
  return total > GROUP_VIEW_CAP ? `Mostrando los primeros ${GROUP_VIEW_CAP}` : null
}

/** Sets a track's kept flag and adjusts the kept total; idempotent, so repeating the same value changes nothing. */
export function applyKeep(tracks: LibraryTrack[], keptBytes: number, id: string, kept: boolean): { tracks: LibraryTrack[]; keptBytes: number } {
  const target = tracks.find((t) => t.id === id)
  if (!target || target.kept === kept) return { tracks, keptBytes }
  const delta = kept ? target.size_bytes : -target.size_bytes
  return { tracks: tracks.map((t) => (t.id === id ? { ...t, kept } : t)), keptBytes: Math.max(keptBytes + delta, 0) }
}

/** Index a radio group moves to for a key (WAI-ARIA radio pattern, wrapping), or null when the key is not handled. */
export function nextRadioIndex(key: string, current: number, count: number): number | null {
  if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % count
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + count) % count
  if (key === "Home") return 0
  if (key === "End") return count - 1
  return null
}
