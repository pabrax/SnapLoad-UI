"use client"

import { useRef } from "react"
import type { KeyboardEvent } from "react"
import { X } from "lucide-react"
import type { LibraryView } from "@/src/lib/library-state"
import type { SortKey } from "@/src/lib/library-view"

const VIEWS: { value: LibraryView; label: string }[] = [
  { value: "songs", label: "Canciones" },
  { value: "albums", label: "Álbumes" },
  { value: "artists", label: "Artistas" },
]

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "recent", label: "Recientes" },
  { value: "title", label: "Título (A-Z)" },
  { value: "artist", label: "Artista (A-Z)" },
  { value: "duration", label: "Duración" },
]

interface LibraryToolbarProps {
  query: string
  onQueryChange: (query: string) => void
  view: LibraryView
  onViewChange: (view: LibraryView) => void
  sort: SortKey
  onSortChange: (sort: SortKey) => void
  summary: string
  groupFilterLabel?: string | null
  onClearGroupFilter?: () => void
}

export default function LibraryToolbar({
  query,
  onQueryChange,
  view,
  onViewChange,
  sort,
  onSortChange,
  summary,
  groupFilterLabel = null,
  onClearGroupFilter,
}: LibraryToolbarProps) {
  const radios = useRef<(HTMLButtonElement | null)[]>([])

  const moveView = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const next = (index + step + VIEWS.length) % VIEWS.length
    onViewChange(VIEWS[next].value)
    radios.current[next]?.focus()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-2xl font-bold text-foreground">Tu biblioteca</h2>
        {summary && <p className="text-sm text-muted-foreground">{summary}</p>}
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="min-w-0 md:flex-1">
          <label htmlFor="library-search" className="mb-1.5 block text-base font-bold text-foreground">
            Buscar en la biblioteca
          </label>
          <input
            id="library-search"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Título o artista"
            autoComplete="off"
            className="min-h-12 w-full rounded-2xl border-2 border-mode bg-background px-4 text-foreground shadow-[3px_3px_0_var(--mode)] placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          />
        </div>

        <div role="radiogroup" aria-label="Vista" className="flex flex-wrap gap-1.5 md:shrink-0 md:gap-2">
          {VIEWS.map(({ value, label }, index) => {
            const selected = view === value
            return (
              <button
                key={value}
                ref={(node) => {
                  radios.current[index] = node
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => onViewChange(value)}
                onKeyDown={(event) => moveView(event, index)}
                className={`min-h-11 rounded-full border-2 border-mode px-3 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:px-5 ${selected ? "bg-mode text-mode-ink" : "text-mode hover:bg-mode hover:text-mode-ink"}`}
              >
                {label}
              </button>
            )
          })}
        </div>

        <div className="md:shrink-0">
          <label htmlFor="library-sort" className="mb-1.5 block text-base font-bold text-foreground">
            Ordenar por
          </label>
          <select
            id="library-sort"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as SortKey)}
            className="min-h-11 rounded-full border-2 border-mode bg-background px-4 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {SORT_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {groupFilterLabel && (
        <button
          type="button"
          onClick={onClearGroupFilter}
          aria-label={`Quitar filtro ${groupFilterLabel}`}
          className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border-2 border-mode px-4 font-bold text-mode hover:bg-mode hover:text-mode-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span className="truncate">{groupFilterLabel}</span>
          <X aria-hidden="true" className="size-4 shrink-0" />
        </button>
      )}
    </div>
  )
}
