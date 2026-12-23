import { Music2, Play } from "lucide-react"
import type { TrackGroup } from "@/src/lib/library-view"
import { tileColor } from "@/src/components/features/library/TrackRowItem"

interface GroupCardProps {
  group: TrackGroup
  onOpen: () => void
  onPlay: () => void
}

export default function GroupCard({ group, onOpen, onPlay }: GroupCardProps) {
  return (
    <li className="lift group relative rounded-2xl border-2 border-surface-border bg-card">
      <button type="button" onClick={onOpen} aria-label={`Abrir ${group.title}`} className="block w-full min-w-0 rounded-2xl p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <span className="mb-2 block aspect-square overflow-hidden rounded-xl border-2 border-plum">
          {group.coverId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/library/${group.coverId}/cover`} alt="" width={200} height={200} loading="lazy" decoding="async" className="size-full bg-plum-raised object-cover" />
          ) : (
            <span aria-hidden="true" className={`flex size-full items-center justify-center ${tileColor(group.key)}`}>
              <Music2 className="size-1/3 text-plum" />
            </span>
          )}
        </span>
        <span className="line-clamp-2 break-words text-sm font-bold leading-snug text-foreground">{group.title}</span>
        <span data-group-subtitle className="block text-balance break-words text-xs text-muted-foreground">{group.subtitle}</span>
      </button>
      <button
        type="button"
        onClick={onPlay}
        aria-label={`Reproducir ${group.title}`}
        className="absolute right-5 top-5 flex size-11 items-center justify-center rounded-full border-2 border-plum bg-sun text-plum opacity-100 shadow-[2px_2px_0_var(--cassette)] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
      >
        <Play aria-hidden="true" className="size-5" />
      </button>
    </li>
  )
}
