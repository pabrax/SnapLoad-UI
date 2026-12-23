"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/src/components/ui/alert-dialog"
import { listDuplicates, listTracks, removeTrack, setKept } from "@/src/lib/library-client"
import { duplicateIds, groupTracks } from "@/src/lib/library-view"
import type { SortKey } from "@/src/lib/library-view"
import { applyKeep, loadProgressLabel, shouldAutoLoad, summaryLabel, visibleTracks } from "@/src/lib/library-state"
import type { GroupFilter, LibraryView } from "@/src/lib/library-state"
import GroupCard from "@/src/components/features/library/GroupCard"
import LibraryToolbar from "@/src/components/features/library/LibraryToolbar"
import TrackRowItem, { TRACK_ROW_GRID } from "@/src/components/features/library/TrackRowItem"
import type { LibraryTrack } from "@/src/types/api"
import { usePlayer } from "@/src/components/features/player/PlayerProvider"

const PAGE_SIZE = 50
const SEARCH_DEBOUNCE_MS = 300

type Status = "loading" | "ready" | "error"

interface LibraryPanelProps {
  // Sends the user to the audio download tab (shown in the empty state)
  onGoToDownloads: () => void
  // Text the search starts with (e.g. coming from the "already in your library" card)
  initialQuery?: string
}

/** Empty-library drawing, inline (no asset to load); colors come from tokens. */
function EmptyLibraryArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 160 110" className="mx-auto mb-4 h-28 w-40">
      <rect x="6" y="10" width="148" height="90" rx="14" className="fill-raised stroke-input" strokeWidth="3" />
      <rect x="22" y="22" width="116" height="38" rx="8" className="fill-surface-border" />
      <rect x="30" y="30" width="60" height="6" rx="3" className="fill-foreground" />
      <rect x="30" y="42" width="42" height="6" rx="3" className="fill-muted-foreground" />
      <circle cx="52" cy="78" r="12" className="fill-background stroke-input" strokeWidth="3" />
      <circle cx="108" cy="78" r="12" className="fill-background stroke-input" strokeWidth="3" />
      <circle cx="52" cy="78" r="4" className="fill-input" />
      <circle cx="108" cy="78" r="4" className="fill-input" />
      <rect x="66" y="70" width="28" height="16" rx="4" className="fill-background stroke-input" strokeWidth="2" />
    </svg>
  )
}

/** Placeholder shaped like the content being loaded: song rows or album/artist cards. */
function LoadingSkeleton({ view }: { view: LibraryView }) {
  if (view !== "songs") {
    return (
      <div aria-hidden="true" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="shimmer aspect-square rounded-2xl bg-raised" />
        ))}
      </div>
    )
  }
  return (
    <div aria-hidden="true" className="divide-y divide-surface-border overflow-hidden rounded-2xl border-2 border-surface-border bg-card">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3 px-3 py-2">
          <div className="shimmer size-10 shrink-0 rounded-md bg-raised" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="shimmer h-3 w-2/5 rounded-full bg-raised" />
            <div className="shimmer h-3 w-1/4 rounded-full bg-raised" />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function LibraryPanel({ onGoToDownloads, initialQuery = "" }: LibraryPanelProps) {
  const player = usePlayer()
  // Tracks and their kept size change together, so they live in one state to keep updates consistent
  const [library, setLibrary] = useState<{ items: LibraryTrack[]; keptBytes: number }>({ items: [], keptBytes: 0 })
  const { items, keptBytes } = library
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState<Status>("loading")
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null)
  const [query, setQuery] = useState(initialQuery)
  const [debounced, setDebounced] = useState(initialQuery)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreFailed, setLoadMoreFailed] = useState(false)
  const [view, setView] = useState<LibraryView>("songs")
  const [sort, setSort] = useState<SortKey>("recent")
  const [groupFilter, setGroupFilter] = useState<GroupFilter | null>(null)
  const [pendingDelete, setPendingDelete] = useState<LibraryTrack | null>(null)
  const [notice, setNotice] = useState("")
  const [duplicates, setDuplicates] = useState<Set<string>>(new Set())
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set())
  const [focusAfterDelete, setFocusAfterDelete] = useState<{ rowId: string | null } | null>(null)
  const latestRequest = useRef(0)
  const listRef = useRef<HTMLUListElement>(null)

  const markBusy = (id: string, busy: boolean) =>
    setBusyIds((current) => {
      const next = new Set(current)
      if (busy) next.add(id)
      else next.delete(id)
      return next
    })

  // Informational: failing to load duplicates never blocks the library
  const refreshDuplicates = useCallback(async () => {
    const result = await listDuplicates()
    if (result.ok) setDuplicates(duplicateIds(result.data.groups))
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [query])

  const loadFirstPage = useCallback(async () => {
    const request = ++latestRequest.current
    setStatus("loading")
    setLoadingMore(false)
    setLoadMoreFailed(false)
    const result = await listTracks({ limit: PAGE_SIZE, offset: 0, q: debounced })
    if (request !== latestRequest.current) return // a newer search superseded this one
    if (!result.ok) {
      setError({ message: result.error, retryable: result.retryable })
      setStatus("error")
      return
    }
    setLibrary({ items: result.data.tracks, keptBytes: result.data.kept_bytes })
    setTotal(result.data.total)
    setError(null)
    setStatus("ready")
    void refreshDuplicates()
  }, [debounced, refreshDuplicates])

  useEffect(() => {
    void loadFirstPage()
  }, [loadFirstPage])

  const loadMore = async () => {
    const request = ++latestRequest.current
    setLoadingMore(true)
    setLoadMoreFailed(false)
    const result = await listTracks({ limit: PAGE_SIZE, offset: items.length, q: debounced })
    if (request !== latestRequest.current) return
    setLoadingMore(false)
    if (!result.ok) {
      setLoadMoreFailed(true)
      return
    }
    setLibrary((current) => ({ items: [...current.items, ...result.data.tracks], keptBytes: result.data.kept_bytes }))
    setTotal(result.data.total)
  }

  const autoLoading = status === "ready" && !loadingMore && !loadMoreFailed && shouldAutoLoad(view, items.length, total)
  useEffect(() => {
    if (autoLoading) void loadMore()
    // loadMore reads the latest items; re-running on items.length chains the pages one at a time
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoLoading, items.length])

  const changeQuery = (value: string) => {
    setQuery(value)
    setGroupFilter(null)
  }

  const clearSearch = () => {
    changeQuery("")
    setDebounced("")
  }

  const openGroup = (by: GroupFilter["by"], key: string) => {
    setGroupFilter({ by, key })
    setView("songs")
  }

  const toggleKept = async (track: LibraryTrack) => {
    if (busyIds.has(track.id)) return
    markBusy(track.id, true)
    const result = await setKept(track.id, !track.kept)
    markBusy(track.id, false)
    if (!result.ok) {
      setNotice(`No se pudo actualizar «${track.title ?? "Sin título"}»: ${result.error}`)
      return
    }
    setLibrary((current) => {
      const next = applyKeep(current.items, current.keptBytes, track.id, result.data.kept)
      return { items: next.tracks, keptBytes: next.keptBytes }
    })
    setNotice(result.data.kept ? "Canción conservada" : "La canción se eliminará con la limpieza automática")
  }

  const songs = visibleTracks(items, sort, groupFilter)

  // Runs after the deletion has rendered: the row that took the deleted one's place (or the search box) gets focus
  useEffect(() => {
    if (!focusAfterDelete) return
    const row = focusAfterDelete.rowId && listRef.current?.querySelector(`[data-row-id="${focusAfterDelete.rowId}"] button[aria-label^="Reproducir"]`)
    const target = row || document.getElementById("library-search")
    if (target instanceof HTMLElement) target.focus()
    setFocusAfterDelete(null)
  }, [focusAfterDelete])

  const confirmDelete = async () => {
    const track = pendingDelete
    setPendingDelete(null)
    if (!track || busyIds.has(track.id)) return
    markBusy(track.id, true)
    const result = await removeTrack(track.id)
    markBusy(track.id, false)
    if (!result.ok) {
      setNotice(`No se pudo eliminar «${track.title ?? "Sin título"}»: ${result.error}`)
      return
    }
    player.removeTrack(track.id)
    const position = songs.findIndex((t) => t.id === track.id)
    setFocusAfterDelete({ rowId: (songs[position + 1] ?? songs[position - 1])?.id ?? null })
    setLibrary((current) => ({
      items: current.items.filter((t) => t.id !== track.id),
      keptBytes: track.kept ? Math.max(current.keptBytes - track.size_bytes, 0) : current.keptBytes,
    }))
    void refreshDuplicates()
    setTotal((count) => Math.max(count - 1, 0))
    setNotice(`Eliminada «${track.title ?? "Sin título"}»`)
  }

  const groupFilterTitle = groupFilter ? (groupTracks(items, groupFilter.by).find((g) => g.key === groupFilter.key)?.title ?? null) : null
  const groupView = view === "albums" ? "album" : view === "artists" ? "artist" : null
  const progressLabel = groupView ? loadProgressLabel(items.length, total) : null
  const loadingEveryTrack = shouldAutoLoad(view, items.length, total) && !loadMoreFailed
  const loadMoreError = (
    <div role="alert" className="text-center">
      <p className="text-foreground">No se pudieron cargar más canciones.</p>
      <button type="button" onClick={() => void loadMore()} className="mt-2 min-h-11 rounded-full bg-mode px-5 font-bold text-mode-ink hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        Reintentar
      </button>
    </div>
  )

  return (
    <div className="space-y-4 md:space-y-5">
      <LibraryToolbar
        query={query}
        onQueryChange={changeQuery}
        view={view}
        onViewChange={setView}
        sort={sort}
        onSortChange={setSort}
        summary={status === "ready" ? summaryLabel(total, keptBytes) : ""}
        groupFilterLabel={groupFilterTitle}
        onClearGroupFilter={() => setGroupFilter(null)}
      />

      <p role="status" aria-live="polite" className="sr-only">
        {notice}
      </p>

      {status === "loading" && (
        <div>
          <p role="status" className="py-2 text-center text-muted-foreground">
            Cargando biblioteca…
          </p>
          <LoadingSkeleton view={view} />
        </div>
      )}

      {status === "error" && error && (
        <div role="alert" className="shake-once rounded-2xl border-2 border-dashed border-destructive bg-destructive/10 p-4 text-foreground">
          <p>{error.message}</p>
          {error.retryable && (
            <button type="button" onClick={() => void loadFirstPage()} className="mt-3 min-h-11 rounded-full bg-mode px-5 font-bold text-mode-ink hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Reintentar
            </button>
          )}
        </div>
      )}

      {status === "ready" && items.length === 0 && (
        <div className="py-8 text-center text-muted-foreground">
          <EmptyLibraryArt />
          {query.trim() !== "" ? (
            <>
              <p>Sin resultados para «{query.trim()}».</p>
              <button type="button" onClick={clearSearch} className="mt-5 min-h-11 rounded-full border-2 border-input px-6 font-bold text-foreground hover:border-mode hover:text-mode focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                Borrar búsqueda
              </button>
            </>
          ) : (
            <>
              <p className="text-base text-foreground">Aún no hay canciones en tu biblioteca.</p>
              <button type="button" onClick={onGoToDownloads} className="mt-5 min-h-11 rounded-full bg-mode px-6 font-bold text-mode-ink hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                Descargar audio
              </button>
            </>
          )}
        </div>
      )}

      {status === "ready" && items.length > 0 && groupView && (
        <ul aria-label={view === "albums" ? "Álbumes" : "Artistas"} className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {groupTracks(items, groupView).map((group) => (
            <GroupCard key={group.key} group={group} onOpen={() => openGroup(groupView, group.key)} onPlay={() => player.playTracks(group.tracks, 0)} />
          ))}
        </ul>
      )}

      {status === "ready" && groupView && (
        <>
          <p className="text-center text-sm text-muted-foreground">{progressLabel}</p>
          <p aria-live="polite" className="sr-only">
            {loadingEveryTrack ? "Cargando todas las canciones…" : loadMoreFailed ? "" : "Canciones cargadas"}
          </p>
          {loadMoreFailed && loadMoreError}
        </>
      )}

      {status === "ready" && items.length > 0 && !groupView && (
        <>
          <div className="overflow-hidden rounded-2xl border-2 border-surface-border bg-card">
            <div role="presentation" data-header className={`hidden border-b border-surface-border text-xs font-semibold text-muted-foreground md:grid ${TRACK_ROW_GRID}`}>
              <span className="col-start-1 text-center">#</span>
              <span data-col="title" className="col-start-3 text-left">Título</span>
              <span data-col="album" className="col-start-4 text-left">Álbum</span>
              <span data-col="quality" className="col-start-5 text-left">Calidad</span>
              <span data-col="duration" className="col-start-6 text-right">Duración</span>
            </div>
            <ul ref={listRef} role="list" aria-label="Canciones" className="divide-y divide-surface-border">
              {songs.map((track, index) => (
                <TrackRowItem
                  key={track.id}
                  track={track}
                  index={index}
                  isCurrent={player.track?.id === track.id}
                  isDuplicate={duplicates.has(track.id)}
                  busy={busyIds.has(track.id)}
                  onPlay={() => player.playTracks(songs, index)}
                  onToggleKeep={() => void toggleKept(track)}
                  onDelete={() => setPendingDelete(track)}
                />
              ))}
            </ul>
          </div>

          {loadMoreFailed && loadMoreError}
          {!loadMoreFailed && items.length < total && (
            <div className="text-center">
              <button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="min-h-11 rounded-full border-2 border-input px-6 font-bold text-foreground hover:border-mode hover:text-mode focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60">
                {loadingMore ? "Cargando…" : "Cargar más"}
              </button>
            </div>
          )}
        </>
      )}

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent className="max-w-md border-surface-border bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-bold text-foreground">¿Eliminar esta canción?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              «{pendingDelete?.title ?? "Sin título"}» se borrará del servidor y no se puede recuperar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-input">Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive hover:brightness-110" onClick={() => void confirmDelete()}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
