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
