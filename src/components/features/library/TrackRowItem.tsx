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
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-foreground transition-colors hover:bg-plum-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-disabled:cursor-not-allowed aria-disabled:opacity-60"

// Shared by the list header and every row so their columns line up: phone = cover | stacked text and actions, md+ = full table.
export const TRACK_ROW_GRID =
  "grid grid-cols-[40px_minmax(0,1fr)] items-center gap-x-3 px-3 py-2 md:grid-cols-[32px_40px_minmax(0,2fr)_minmax(0,1fr)_112px_56px_92px]"

// Covers without art get a colored tile; the color is derived from the id so it stays stable between renders.
const TILE_COLORS = ["bg-coral", "bg-violet", "bg-sun", "bg-mint"]
export const tileColor = (id: string) => TILE_COLORS[[...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TILE_COLORS.length]

function QualityChip({ quality, note }: { quality: string; note: string | null }) {
  return (
    <span title={note ?? undefined} className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums ${note ? "border-sun text-sun" : "border-surface-border text-muted-foreground"}`}>
      {quality}
      {note && <span className="sr-only">. {note}</span>}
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
        className="col-start-1 row-span-3 row-start-1 z-10 flex size-11 self-start items-center justify-center justify-self-center rounded-md text-foreground opacity-100 hover:bg-plum/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:row-span-1 md:row-start-1 md:self-center md:bg-plum-raised md:opacity-0 md:hover:opacity-100 md:focus-visible:opacity-100 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
      >
        <Play aria-hidden="true" className="size-5" />
      </button>
      <span className="col-start-1 row-span-3 row-start-1 size-10 self-start overflow-hidden rounded-md md:col-start-2 md:row-span-1 md:row-start-1 md:self-center">
        {row.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={row.coverUrl} alt="" width={40} height={40} loading="lazy" decoding="async" className="size-full bg-plum-raised object-cover" />
        ) : (
          <span aria-hidden="true" className={`flex size-full items-center justify-center ${tileColor(track.id)}`}>
            <Music2 className="size-1/2 text-plum" />
          </span>
        )}
      </span>
      <div data-col="title" className="col-span-2 col-start-2 row-start-1 min-w-0 md:col-span-1 md:col-start-3">
        <span data-title className={`block truncate text-sm font-bold ${isCurrent ? "text-sun" : "text-foreground"}`}>
          {row.title}
          {isCurrent && <span className="sr-only"> (en reproducción)</span>}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{row.artist}</span>
      </div>
      <span data-col="album" className="col-start-4 row-start-1 hidden min-w-0 truncate text-left text-sm text-muted-foreground md:block">{track.album ?? ""}</span>
      <div className="col-span-2 col-start-2 row-start-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 md:col-span-1 md:contents">
        <span data-col="quality" className="min-w-0 text-left empty:hidden md:col-start-5 md:row-start-1">
          {row.quality && <QualityChip quality={row.quality} note={row.qualityNote} />}
        </span>
        <span data-col="duration" className="text-sm tabular-nums text-muted-foreground md:col-start-6 md:row-start-1 md:text-right">{row.duration}</span>
        {isDuplicate && (
          <span title="Parece la misma canción que otra de tu biblioteca. No se borra nada solo." className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-coral px-2 py-0.5 text-xs font-semibold text-coral md:col-start-3 md:row-start-2 md:justify-self-start">
            <Copy aria-hidden="true" className="size-3 shrink-0" />
            Posible duplicado
          </span>
        )}
      </div>
      <div className="col-span-2 col-start-2 row-start-3 flex justify-end gap-0.5 md:col-span-1 md:col-start-7 md:row-start-1">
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
