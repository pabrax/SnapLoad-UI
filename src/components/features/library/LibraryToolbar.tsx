"use client"

import { useRef } from "react"
import type { KeyboardEvent } from "react"
import { ChevronDown, X } from "lucide-react"
import { nextRadioIndex } from "@/src/lib/library-state"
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
    const next = nextRadioIndex(event.key, index, VIEWS.length)
    if (next === null) return
    event.preventDefault()
    onViewChange(VIEWS[next].value)
    radios.current[next]?.focus()
  }

  return (
    <div className="space-y-3 lg:space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-2xl font-bold text-foreground">Tu biblioteca</h2>
        {summary && <p className="text-sm text-muted-foreground">{summary}</p>}
      </div>

      <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:gap-3">
        <div className="min-w-0 lg:flex-1">
          <label htmlFor="library-search" className="mb-1 block text-sm font-bold text-foreground lg:mb-1.5">
            Buscar en la biblioteca
          </label>
          <input
            id="library-search"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Título o artista"
            autoComplete="off"
            className="h-11 w-full rounded-2xl border-2 border-input bg-background px-4 text-foreground transition-colors hover:border-mode focus-visible:border-mode placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          />
        </div>

        <div role="radiogroup" aria-label="Vista" className="flex flex-wrap gap-1 md:gap-2 lg:shrink-0">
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
                className={`min-h-11 flex-1 rounded-full border-2 px-1.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:flex-none md:px-5 md:text-base ${selected ? "border-mode bg-mode text-mode-ink" : "border-input text-foreground hover:border-mode hover:text-mode"}`}
              >
                {label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 lg:block lg:shrink-0">
          <label htmlFor="library-sort" className="shrink-0 text-sm font-bold text-foreground lg:mb-1.5 lg:block">
            Ordenar por
          </label>
          <div className="relative min-w-36 flex-1 md:flex-none">
            <select
              id="library-sort"
              value={sort}
              onChange={(e) => onSortChange(e.target.value as SortKey)}
              className="h-11 w-full cursor-pointer appearance-none rounded-full border-2 border-input bg-background pl-4 pr-10 text-foreground transition-colors hover:border-mode focus-visible:border-mode focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {SORT_OPTIONS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          </div>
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
