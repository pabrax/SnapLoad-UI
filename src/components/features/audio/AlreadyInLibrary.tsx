"use client"

import { useEffect, useState } from "react"
import { Music2 } from "lucide-react"
import { Button } from "@/src/components/ui/button"
import { useScrollIntoView } from "@/src/components/features/shared/use-scroll-into-view"
import { usePlayer } from "@/src/components/features/player/PlayerProvider"
import { tileColor } from "@/src/components/features/library/TrackRowItem"
import { listTracks } from "@/src/lib/library-client"
import { fileStem, matchWithinPage } from "@/src/lib/library-match"
import { qualityLabel, trackRow } from "@/src/lib/library-view"
import { downloadFile } from "@/src/lib/utils/download-helpers"
import type { LibraryTrack, ProducedFile } from "@/src/types/api"

interface AlreadyInLibraryProps {
  files: ProducedFile[]
  jobId: string | null
  onOpenLibrary: (query: string) => void
  onClean?: () => void
}

const CANDIDATE_LIMIT = 20
const ARTIST_SEPARATOR = " - "

// "Artist - Title" searches by its title part; a stem without separator is already the title.
function titlePart(stem: string): string {
  const at = stem.indexOf(ARTIST_SEPARATOR)
  return at === -1 ? stem : stem.slice(at + ARTIST_SEPARATOR.length).trim()
}

const secondaryButton = "min-h-11 rounded-full border-2 border-input px-5 font-bold text-foreground hover:border-mode hover:text-mode"

export function AlreadyInLibrary({ files, jobId, onOpenLibrary, onClean }: AlreadyInLibraryProps) {
  const ref = useScrollIntoView<HTMLDivElement>()
  const player = usePlayer()
  const [match, setMatch] = useState<LibraryTrack | null>(null)
  const [lookupFailed, setLookupFailed] = useState(false)

  const file = files[0]
  const stem = fileStem(file.name)
  const query = titlePart(stem)

  useEffect(() => {
    let cancelled = false
    setMatch(null)
    setLookupFailed(false)
    void listTracks({ limit: CANDIDATE_LIMIT, q: query }).then((result) => {
      if (cancelled) return
      if (result.ok) setMatch(matchWithinPage(file.name, result.data.tracks, result.data.total))
      else setLookupFailed(true)
    })
    return () => {
      cancelled = true
    }
  }, [file.name, query])

  const handleDownloadAgain = async () => {
    if (!jobId) return
    try {
      await downloadFile(jobId, file.name)
    } catch (e) {
      console.error("Re-download error:", e)
    }
  }

  const row = match ? trackRow(match) : null

  return (
    <div ref={ref} role="status" className="mt-5 rounded-2xl border-2 border-surface-border bg-raised p-4">
      <p className="mb-1 text-base font-bold text-foreground">Ya estaba en tu biblioteca</p>
      <p className="mb-3 text-sm text-muted-foreground">No se descargó nada nuevo.</p>

      <div className="flex items-start gap-3">
        {match && row && (row.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={row.coverUrl} alt="" width={56} height={56} loading="lazy" decoding="async" className="size-14 shrink-0 rounded-xl border-2 border-background bg-raised object-cover" />
        ) : (
          <span aria-hidden="true" className={`flex size-14 shrink-0 items-center justify-center rounded-xl ${tileColor(match.id)}`}>
            <Music2 className="size-1/2 text-foreground" />
          </span>
        ))}
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-bold text-foreground" title={file.name}>{stem}</p>
          {match && row && (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="min-w-0 break-words text-xs text-muted-foreground">{row.artist}</span>
              {qualityLabel(match) && (
                <span className="whitespace-nowrap rounded-full border border-surface-border px-2 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">{qualityLabel(match)}</span>
              )}
            </div>
          )}
          {lookupFailed && <p className="mt-1 text-xs text-muted-foreground">No se pudo buscar en la biblioteca.</p>}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {match && (
          <Button type="button" onClick={() => player.playTracks([match], 0)} className="min-h-11 rounded-full bg-mode px-5 font-bold text-mode-ink hover:brightness-110">
            Reproducir ahora
          </Button>
        )}
        <Button type="button" variant="outline" onClick={() => onOpenLibrary(query)} className={secondaryButton}>
          Ver en la biblioteca
        </Button>
        {jobId && (
          <Button type="button" variant="ghost" onClick={handleDownloadAgain} className="min-h-11 rounded-full text-muted-foreground hover:bg-background hover:text-foreground">
            Descargar el archivo otra vez
          </Button>
        )}
        {onClean && (
          <Button type="button" variant="ghost" onClick={onClean} className="min-h-11 rounded-full text-muted-foreground hover:bg-background hover:text-foreground">
            Limpiar
          </Button>
        )}
      </div>
    </div>
  )
}
