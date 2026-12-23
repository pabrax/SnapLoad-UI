import { AudioLines, Bookmark, BookmarkCheck, Copy, Music2, Play, Trash2 } from "lucide-react"
import { trackRow } from "@/src/lib/library-view"
import type { LibraryTrack } from "@/src/types/api"

interface TrackRowItemProps {
  track: LibraryTrack
  index: number
  isCurrent: boolean
  isDuplicate: boolean
  busy: boolean
  onPlay: () => void
  onToggleKeep: () => void
  onDelete: () => void
}

const actionButton =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-foreground transition-colors hover:bg-plum focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-disabled:cursor-not-allowed aria-disabled:opacity-60"

// Shared by the list header and every row so their columns line up: phone = cover | stacked text and actions, md+ = full table.
export const TRACK_ROW_GRID =
  "grid grid-cols-[40px_minmax(0,1fr)] items-center gap-x-3 px-3 py-2 md:grid-cols-[32px_40px_minmax(0,2fr)_minmax(0,1fr)_112px_56px_92px]"

// Covers without art get a colored tile; the color is derived from the id so it stays stable between renders.
const TILE_COLORS = ["bg-coral", "bg-violet", "bg-sun", "bg-mint"]
export const tileColor = (id: string) => TILE_COLORS[[...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TILE_COLORS.length]

function QualityChip({ quality, note }: { quality: string; note: string | null }) {
  return (
    <span title={note ?? undefined} className={`whitespace-nowrap rounded-full border px-1.5 py-0.5 text-xs font-semibold tabular-nums ${note ? "border-sun text-sun" : "border-surface-border text-muted-foreground"}`}>
      {quality}
      {note && <span className="sr-only">. {note}</span>}
    </span>
  )
}

// The wording collapses to the icon (still read by screen readers) when its container is too narrow for it.
function DuplicateBadge({ className }: { className: string }) {
  return (
    <span title="Parece la misma canción que otra de tu biblioteca. No se borra nada solo." className={`shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-coral px-1.5 text-xs font-semibold leading-3.5 text-coral ${className}`}>
      <Copy aria-hidden="true" className="size-3 shrink-0" />
      <span className="sr-only @[13rem]:not-sr-only @[13rem]:whitespace-nowrap">Posible duplicado</span>
    </span>
  )
}

export default function TrackRowItem({ track, index, isCurrent, isDuplicate, busy, onPlay, onToggleKeep, onDelete }: TrackRowItemProps) {
  const row = trackRow(track)
  return (
    <li
      data-row
      data-row-id={track.id}
      aria-current={isCurrent ? "true" : undefined}
      className={`group hover:bg-plum-raised focus-within:bg-plum-raised ${TRACK_ROW_GRID}`}
    >
      <span aria-hidden="true" className={`col-start-1 row-start-1 hidden justify-center text-sm tabular-nums md:flex ${isCurrent ? "text-sun" : "text-muted-foreground"}`}>
        {isCurrent ? <AudioLines className="size-4" /> : index + 1}
      </span>
      <button
        type="button"
        onClick={onPlay}
        aria-label={`Reproducir ${row.label}`}
        className="col-start-1 row-span-2 row-start-1 z-10 -mt-0.5 flex size-11 self-start items-center justify-center justify-self-center rounded-md border-2 border-transparent bg-plum/50 bg-clip-padding text-foreground opacity-100 hover:bg-plum/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:row-span-1 md:row-start-1 md:mt-0 md:self-center md:border-0 md:bg-plum-raised md:opacity-0 md:hover:opacity-100 md:focus-visible:opacity-100 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
      >
        <Play aria-hidden="true" className="size-5" />
      </button>
      <span className="col-start-1 row-span-2 row-start-1 size-10 self-start overflow-hidden rounded-md md:col-start-2 md:row-span-1 md:row-start-1 md:self-center">
        {row.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={row.coverUrl} alt="" width={40} height={40} loading="lazy" decoding="async" className="size-full bg-plum-raised object-cover" />
        ) : (
          <span aria-hidden="true" className={`flex size-full items-center justify-center ${tileColor(track.id)}`}>
            <Music2 className="hidden size-1/2 text-plum md:block" />
          </span>
        )}
      </span>
      <div data-col="title" className="@container col-start-2 row-start-1 min-w-0 md:col-start-3">
        <span data-title className={`block truncate text-sm font-bold ${isCurrent ? "text-sun" : "text-foreground"}`}>
          {row.title}
          {isCurrent && <span className="sr-only"> (en reproducción)</span>}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="truncate">{row.artist}</span>
          {isDuplicate && <DuplicateBadge className="hidden md:inline-flex" />}
        </span>
      </div>
      <span data-col="album" className="col-start-4 row-start-1 hidden min-w-0 truncate text-left text-sm text-muted-foreground md:block">{track.album ?? ""}</span>
      <div className="col-start-2 row-start-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 md:contents">
        <span data-col="quality" className="min-w-0 text-left empty:hidden md:col-start-5 md:row-start-1">
          {row.quality && <QualityChip quality={row.quality} note={row.qualityNote} />}
        </span>
        <span data-col="duration" className="text-sm tabular-nums text-muted-foreground md:col-start-6 md:row-start-1 md:text-right">{row.duration}</span>
      </div>
      <div className="@container col-span-2 col-start-1 row-start-3 flex items-center justify-end gap-0.5 max-md:-mr-2 md:col-span-1 md:col-start-7 md:row-start-1">
        {isDuplicate && <DuplicateBadge className="mr-auto inline-flex md:hidden" />}
        <button
          type="button"
          onClick={onToggleKeep}
          aria-disabled={busy}
          aria-pressed={track.kept}
          aria-label={`Conservar ${row.title}`}
          title={track.kept ? "Conservada: no se elimina sola" : "Se eliminará con la limpieza automática"}
          className={`${actionButton} ${track.kept ? "text-sun" : ""}`}
        >
          {track.kept ? <BookmarkCheck aria-hidden="true" className="size-5" /> : <Bookmark aria-hidden="true" className="size-5" />}
        </button>
        <button type="button" onClick={onDelete} aria-disabled={busy} aria-label={`Eliminar ${row.title}`} className={`${actionButton} hover:text-tomato`}>
          <Trash2 aria-hidden="true" className="size-5" />
        </button>
      </div>
    </li>
  )
}
