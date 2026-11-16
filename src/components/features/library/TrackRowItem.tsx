import { AudioLines, Bookmark, BookmarkCheck, Copy, Music2, Play, Trash2 } from "lucide-react"
import { trackRow } from "@/src/lib/library-view"
import type { LibraryTrack } from "@/src/types/api"

interface TrackRowItemProps {
  track: LibraryTrack
  index: number
  isCurrent: boolean
  isDuplicate: boolean
  onPlay: () => void
  onToggleKeep: () => void
  onDelete: () => void
}

const actionButton =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-foreground transition-colors hover:bg-plum-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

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

export default function TrackRowItem({ track, index, isCurrent, isDuplicate, onPlay, onToggleKeep, onDelete }: TrackRowItemProps) {
  const row = trackRow(track)
  return (
    <li
      aria-current={isCurrent ? "true" : undefined}
      className="group grid grid-cols-[40px_minmax(0,1fr)_auto_auto] items-center gap-x-3 px-3 py-2 hover:bg-plum-raised focus-within:bg-plum-raised md:grid-cols-[48px_40px_minmax(0,2fr)_minmax(0,1fr)_auto_auto_auto]"
    >
      <span aria-hidden="true" className={`col-start-1 row-start-1 hidden justify-center text-sm tabular-nums md:flex ${isCurrent ? "text-sun" : "text-muted-foreground"}`}>
        {isCurrent ? <AudioLines className="size-4" /> : index + 1}
      </span>
      <button
        type="button"
        onClick={onPlay}
        aria-label={`Reproducir ${row.label}`}
        className="col-start-1 row-start-1 z-10 flex size-10 items-center justify-center justify-self-center rounded-md text-foreground opacity-0 hover:bg-plum/60 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring group-hover:opacity-100 group-focus-within:opacity-100 md:bg-plum-raised"
      >
        <Play aria-hidden="true" className="size-5" />
      </button>
      <span className="col-start-1 row-start-1 size-10 overflow-hidden rounded-md md:col-start-2">
        {row.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={row.coverUrl} alt="" width={40} height={40} loading="lazy" decoding="async" className="size-full bg-plum-raised object-cover" />
        ) : (
          <span aria-hidden="true" className={`flex size-full items-center justify-center ${tileColor(track.id)}`}>
            <Music2 className="size-1/2 text-plum" />
          </span>
        )}
      </span>
      <div className="col-start-2 row-start-1 min-w-0 md:col-start-3">
        <span className={`block truncate text-sm font-bold ${isCurrent ? "text-sun" : "text-foreground"}`}>
          {row.title}
          {isCurrent && <span className="sr-only"> (en reproducción)</span>}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{row.artist}</span>
        <div className="flex flex-wrap gap-1 empty:hidden">
          {row.quality && (
            <span className="md:hidden">
              <QualityChip quality={row.quality} note={row.qualityNote} />
            </span>
          )}
          {isDuplicate && (
            <span title="Parece la misma canción que otra de tu biblioteca. No se borra nada solo." className="mt-0.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-coral px-2 py-0.5 text-xs font-semibold text-coral">
              <Copy aria-hidden="true" className="size-3 shrink-0" />
              Posible duplicado
            </span>
          )}
        </div>
      </div>
      <span className="row-start-1 hidden min-w-0 truncate text-sm text-muted-foreground md:col-start-4 md:block">{track.album ?? ""}</span>
      <span className="row-start-1 hidden md:col-start-5 md:block">{row.quality && <QualityChip quality={row.quality} note={row.qualityNote} />}</span>
      <span className="col-start-3 row-start-1 text-sm tabular-nums text-muted-foreground md:col-start-6">{row.duration}</span>
      <div className="col-start-4 row-start-1 flex justify-end gap-0.5 md:col-start-7">
        <button
          type="button"
          onClick={onToggleKeep}
          aria-pressed={track.kept}
          aria-label={`Conservar ${row.title}`}
          title={track.kept ? "Conservada: no se elimina sola" : "Se eliminará con la limpieza automática"}
          className={`${actionButton} ${track.kept ? "text-sun" : ""}`}
        >
          {track.kept ? <BookmarkCheck aria-hidden="true" className="size-5" /> : <Bookmark aria-hidden="true" className="size-5" />}
        </button>
        <button type="button" onClick={onDelete} aria-label={`Eliminar ${row.title}`} className={`${actionButton} hover:text-tomato`}>
          <Trash2 aria-hidden="true" className="size-5" />
        </button>
      </div>
    </li>
  )
}
