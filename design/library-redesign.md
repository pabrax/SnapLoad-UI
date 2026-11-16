# Library redesign + "already in library" state

Status: spec, not implemented. Language of UI copy: Spanish (as the repo). Verified = read in this run; `unverified` = not read.

## 0. Verified anchors
- `src/components/features/library/LibraryPanel.tsx` (314 lines): a 2/3/4-col card grid only, search (debounce 300 ms, PAGE_SIZE 50), "Cargar más", keep (Bookmark) / delete (Trash2 + AlertDialog), "Posible duplicado" chip, quality chip with `quality_note` title, cassette empty state, `role="status"` sr-only notice, `onGoToDownloads` prop (l.25-28).
- `src/lib/library-view.ts`: `trackRow`, `formatDuration`, `formatBytes`, `qualityLabel`, `duplicateIds`. `src/lib/library-client.ts`: `listTracks`, `listDuplicates`, `setKept`, `removeTrack`.
- `usePlayer()` (PlayerProvider.tsx:16-30): `track`, `playTracks(queue,index)`, `toggle`, `removeTrack`. Whether it exposes `playing` state: `unverified` (only grep lines read).
- Tokens (`src/styles/globals.css:26-61,96-117`): plum, plum-surface, plum-raised, cassette, coral, violet, sun, mint, tomato, `--mode`, `--surface-border`, `--muted-foreground`, `--ring`(sun), fonts `font-display` (Unbounded) / `font-sans` (Geist). Classes `.shimmer` (10 iterations, finite), `.lift`, `.shake-once`, with a `prefers-reduced-motion` block (l.266+).
- Components: `AlertDialog*` (ui/alert-dialog), `Button` (ui/button), `SuccessBurst`, `FileDownloadActions`, `useScrollIntoView`, `DownloadSuccess` (mint card, `role="status"`). `app/page.tsx:20,49`: LibraryPanel is dynamically imported; the Library tab is `setTab('library')` (TabType in api.ts:139).
- **Not found:** any "already exists" signal in `AudioDownloadForm.tsx` (grep for meta/library/existing: 0 matches) or in api.ts types (`StatusResponse.meta` is `Record<string, any>`, api.ts:37). See NEEDS in section 9.

## 1. User goal and primary task
One owner, desktop first. Goal: browse a personal library and start music in one action, find a song fast, tidy (keep/delete duplicates). Secondary: when a download is a duplicate, be told truthfully and play the existing one instead.

## 2. Flow
Library (happy path)
1. Open tab Biblioteca -> Songs view, sorted "Recientes" (API order, unverified as newest-first; see Q3).
2. Scan the table; hover/focus a row, press play on the cover thumb (or double-click / Enter on the row title button) -> `playTracks(items, index)`; row shows now-playing indicator; PlayerBar already plays.
3. Search narrows (server `q`); count line updates.
4. Switch to Albums -> click a card -> Songs view filtered to that album (chip "Álbum: X  x" to clear). Same for Artists.
5. Keep / delete from the row actions; duplicates flagged inline.

Already-exists (form)
1. User submits URL; backend answers the song already exists (nothing downloaded).
2. Form shows the "Ya estaba en tu biblioteca" card (not the mint success card) with cover, title, artist, quality.
3. Primary: "Reproducir ahora" -> `playTracks([existing],0)`. Secondary: "Ver en la biblioteca". Tertiary: "Descargar el archivo otra vez".

## 3. Screens
### 3.1 Library header
Purpose: orient + find. Hierarchy: (a) title row "Tu biblioteca" (`font-display`) with summary "128 canciones · 612 MB conservadas" (existing `formatBytes(keptBytes)`; label stays "conservadas", honest: kept_bytes is only kept files); (b) search input (existing field style, label stays visible "Buscar en la biblioteca", full width on phone); (c) controls row: segmented view switch Canciones | Álbumes | Artistas, Sort select. Primary action: search / play.
Performance: header renders from `status`; no fetch of its own.

### 3.2 Songs view (default): dense table
Columns (desktop >= 768px): [#/play 48px] [cover 40px + Title over Artist] [Álbum] [Calidad badge] [Duración] [actions]. Use `<ul role="list">` of rows with CSS grid, not `<table>`, unless virtualizing is needed (not this iteration); if `<table>` is chosen keep real `th scope="col"`. Sorted column header buttons expose `aria-sort`.
Row: hover/focus-within -> bg `plum-raised`; the index cell turns into a play button (icon Play, lucide, already a dependency). Now-playing row: title in `sun`, `AudioLines` icon (already imported) replaces the index, `aria-current="true"`; no animation (static icon). Quality badge: existing chip styling (sun border when `quality_note`). Duplicate: existing coral "Posible duplicado" chip under title on phone, inline on desktop. Actions: keep (aria-pressed) and delete, kept always visible (not hover-only; touch + keyboard). Primary action: play row.
Cover: `<img loading="lazy" decoding="async" width=40 height=40>` from `/api/library/{id}/cover`; fallback tile `tileColor(id)` + `Music2` (existing logic). 40px thumbs keep payload small; the cover endpoint's returned size is `unverified` (if full-size, flag in Q4).
Performance: 50 rows/page, "Cargar más" kept (no infinite scroll, no virtualization this iteration); only first screen of covers loads (lazy).

### 3.3 Albums / Artists grid
Purpose: browse by grouping. Cards in the existing grid (`grid-cols-2 sm:3 lg:4/5`), existing `.lift` card style. Card: square cover (cover of first track with `has_cover`, else colored tile), title (album or artist; `line-clamp-2`), subline "N canciones" (+ artist for albums, "Varios artistas" if >1). Tracks with `album` null go to the group "Sin álbum" (last); `artist` null to "Artista desconocido" (existing constant). Primary action: open card (= filter Songs). Secondary on card: play button overlay `aria-label="Reproducir álbum X"` -> `playTracks(groupTracks,0)`.
Data limit: grouping is client-side over loaded tracks only (API has no group endpoint). On entering Albums/Artists, auto-load remaining pages sequentially (50 each, cap 1000 tracks) with progress text "Cargando 150 de 420…"; if total > cap show "Mostrando los primeros 1000". Search applies (server `q`).
Performance: covers lazy; the grid uses one cover per group (not per track).

### 3.4 Already-in-library card (form)
New component replaces `DownloadSuccess` only when the existing-track signal is present. Container like the success card but border `violet` + bg `violet/10` (info, not success; no `SuccessBurst`, no mint, so it is visibly not a "downloaded" outcome). Hierarchy: icon + heading "Ya estaba en tu biblioteca" -> 56px cover + title / artist / quality chip -> line "No se descargó nada nuevo." -> actions. Primary: "Reproducir ahora" (`bg-mode` filled, `Button`). Secondary: "Ver en la biblioteca" (outline; `setTab('library')` + prefill search with the title, see Q2). Tertiary text button: "Descargar el archivo otra vez" (confirms nothing; it triggers the browser download of the existing library file through `/api/library/[id]/stream`, `download` attr; forcing a re-download job is a backend change, out of scope).
Performance: no additional request; cover lazy 56px.

## 4. States
Library
- Loading: heading + `role="status"` "Cargando biblioteca…" + 8 skeleton rows (table) or 4 tiles (grid) using `.shimmer` (finite). aria-busy on the list.
- Empty (no tracks, no query): existing `EmptyCassette` + "Tu biblioteca está vacía." / "Las canciones que descargues en Audio aparecerán aquí." + button "Descargar audio" (`onGoToDownloads`). Header controls disabled (`disabled`, 60% opacity, still 4.5:1 not required for disabled but keep legible).
- No results: "Sin resultados para «x»." + button "Borrar búsqueda" (focus returns to the input). In a filtered Album/Artist: "Ese álbum ya no tiene canciones." + "Quitar filtro".
- Error (first page): existing `role="alert"` tomato card, text from API, "Reintentar" when retryable. Load-more error: sr-only notice (existing) PLUS a visible inline line under the list "No se pudieron cargar más. Reintentar" (currently only announced, invisible to sighted users).
- Success: keep/delete -> notice announced (existing) and a visible toast-like line is deferred; row updates in place. Delete: AlertDialog unchanged; after deletion focus moves to the next row's title button (or the search input if the list is empty).
- Disabled: "Cargar más" while loading (existing); keep/delete buttons `disabled` while their request is pending (new, avoids double toggles).
- Grouping loading: progress text above, grid shows loaded groups so far.
Already-exists card
- Loading: n/a (card appears at job completion); while the job runs the existing progress UI is unchanged.
- Error: if the existing track fails to play, inline `role="alert"` "No se pudo reproducir. Prueba con «Descargar el archivo otra vez»." If the track's cover is missing: colored tile.
- Existing track deleted meanwhile (stream 404): "Esta canción ya no está en la biblioteca." and actions 1-2 disabled; Descargar hidden; offer "Descargar de nuevo desde el enlace" (resubmits the form, Q1).
- Disabled: "Reproducir ahora" disabled while player is loading that track; label stays.
- Success: after play, button text "Reproduciendo" + `AudioLines` icon, `aria-pressed`; the card stays.

## 5. Tokens / components used (all found)
Colors: `plum`, `plum-surface`, `plum-raised`, `cassette`, `coral` (primary CTA, duplicate), `violet` (info card, Artists accent), `sun` (now-playing, focus ring `ring`), `mint` (keep), `tomato` (errors/delete), `mode`/`mode-ink`, `card`, `surface-border`, `muted-foreground`. Fonts: `font-display` for headings/counts only, `font-sans` for rows. Existing: `AlertDialog*`, `Button`, `EmptyCassette` (local to LibraryPanel; export it if reused), `tileColor` (local), `actionButton` class string (local), `.shimmer`, `.lift`, `.shake-once`, `useScrollIntoView`. No new tokens, no new dependencies. Icons from `lucide-react` (already imported: AudioLines, Bookmark, BookmarkCheck, Copy, Music2, Trash2; adding Play, Search, ChevronUp/Down from the same package, whether these exist in the installed version: `unverified`).

## 6. Accessibility (WCAG 2.2 AA)
- Contrast: cassette on plum/plum-surface and sun on plum are high contrast (computed ratios `unverified`; verify `sun`/`violet`/`coral` small text (12px chips) >= 4.5:1 on `plum-surface` with a check before merge); do not use `muted-foreground` below 14px for essential info.
- Keyboard order: skip nothing; Tab: search -> view switch (one tab stop, arrow keys move; `role="radiogroup"` of radios or `tablist`) -> sort -> list. In the list each row has stops: play/title button, keep, delete (tab, no roving, simple and predictable). Enter/Space on the title button plays. Global player shortcuts already ignore buttons (player-shortcuts.ts: unverified detail).
- Names: play button visible text drives name (existing pattern "Reproducir " sr-only + title, WCAG 2.5.3); keep `aria-label="Conservar {title}"` + `aria-pressed`; delete `aria-label="Eliminar {title}"`. Now-playing: `aria-current="true"` plus sr-only " (en reproducción)". Quality note remains an sr-only sentence (not tooltip only). View switch announces counts via the `role="status"` region ("Mostrando 24 álbumes").
- Focus: `focus-visible` 2px `ring` outline (existing); never hidden by sticky header (scroll-padding-top on the list). Row focus ring is inside the row (offset-2 may clip in overflow-hidden: use ring-inset).
- Targets: all buttons >= 44x44 (existing `min-h-11 min-w-11`), above the 24px minimum; thumb play overlay 40px target inside a 56px row.
- Motion: no infinite animation; `.shimmer` is finite and the reduced-motion block disables it; `.lift` hover is covered. Now-playing icon static.
- Sort `<select>` native with a visible `<label>`; sort result announced via status.
- Dialog focus: AlertDialog existing (traps and returns focus).

## 7. Phone (390px)
- Header stacks: title+count; full-width search; view switch full-width segmented (3 equal segments >= 44px); sort as a second full-width row.
- Songs: rows become 2-line: [cover 48px] [title / artist · duración] [overflow? no: keep + delete icons 44px right]. Album column and quality badge move under the artist line (badge only, album hidden; shown in title attr/sr-only). Duplicate chip wraps below. Row height ~72px. No horizontal scroll.
- Albums/Artists: `grid-cols-2`, gap 12px, card text 14px.
- Already-exists card: cover 48px left, text right; actions stack full-width: Reproducir ahora, Ver en la biblioteca, text link.
- PlayerBar overlap: list gets bottom padding equal to PlayerBar height (height `unverified`; verify in `PlayerBar.tsx`).
- LCP: nothing above the fold except text; covers lazy and 40-56px; no hero image, no new fonts.

## 8. UX copy (es)
- Header: "Tu biblioteca"; "{n} canciones · conservadas: {size}"; singular "1 canción".
- Views: "Canciones", "Álbumes", "Artistas". Sort label "Ordenar por": "Recientes", "Título (A-Z)", "Artista (A-Z)", "Duración".
- Cards: "{n} canciones", "Sin álbum", "Varios artistas", "Reproducir álbum {x}".
- Empty: "Tu biblioteca está vacía." / "Las canciones que descargues en Audio aparecerán aquí." / "Descargar audio".
- No results: "Sin resultados para «{q}»." / "Borrar búsqueda".
- Errors: API message verbatim + "Reintentar"; "No se pudieron cargar más canciones." + "Reintentar".
- Delete (existing): "¿Eliminar esta canción?" / "«{t}» se borrará del servidor y no se puede recuperar." / "Cancelar" "Eliminar".
- Exists card: "Ya estaba en tu biblioteca" / "No se descargó nada nuevo." / "Reproducir ahora" / "Ver en la biblioteca" / "Descargar el archivo otra vez" / "Reproduciendo".

## 9. Scope for this iteration
IN: toolbar (search, summary, view switch, sort), Songs table, Albums/Artists grids built client-side, filter-by-group, now-playing, visible load-more error, phone layout, already-exists card.
DEFERRED: album/artist detail pages, virtualization, multi-select/bulk actions, playlists, play-all queue buttons beyond group play, drag sort, quality filters, a visible toast for keep/delete, backend grouping endpoint, re-download as a forced job.

### 4 implementer tasks (each <= ~150 changed lines)
1. **Pure logic** `src/lib/library-view.ts` (+ test next to existing tests, file name `library-view.test.ts`; existing test location `unverified`): add `sortTracks(tracks, key)`, `groupBy(tracks, "album"|"artist")` returning `{key,title,subtitle,coverId|null,tracks}`, stable "Sin álbum"/"Artista desconocido" last. Acceptance: `npm test` (node --test) passes new cases: null album grouping, sort stability, tie-break by title, empty input.
2. **Toolbar + shell** new `src/components/features/library/LibraryToolbar.tsx`, edit `LibraryPanel.tsx` (state `view`, `sort`, `groupFilter`, auto-load for group views with cap 1000, no-results/empty/error states). Acceptance: manual at 1280 and 390px: switch views keeps search; `npx tsc --noEmit` clean; axe/keyboard check of the radiogroup.
3. **Songs table and group grid** new `TrackRowItem.tsx` and `GroupCard.tsx` in `features/library/`, replace the card grid in `LibraryPanel.tsx`. Acceptance: row hover/focus shows play, now-playing row has `aria-current`, keep/delete work, no horizontal scroll at 390px, covers have `loading="lazy"`.
4. **Already-exists state** new `src/components/features/audio/AlreadyInLibrary.tsx` + wiring in `AudioDownloadForm.tsx` (renders instead of `DownloadSuccess`) + `app/page.tsx` callback to open the Library (prop `onOpenLibrary`). Pure helper `src/lib/library-match.ts` (+ node test) that maps the backend signal to `LibraryTrack | null`. Acceptance: node test for the helper; manual: signal present -> violet card, absent -> unchanged success card; Reproducir ahora starts the player.
Blocked until Q1 is answered (task 4).

## 10. Open questions for the owner
- Q1 NEEDS: the exact field in the download job result (meta or enqueue response) that says "already exists" and gives the existing track id. I found none in the UI code. Without it task 4 cannot detect the state; the UI must not guess by title match.
- Q2 "Ver en la biblioteca": prefill search with the title (simple, chosen) or scroll to and highlight the row (needs id-based lookup; deferred)?
- Q3 Default sort: is the API list order newest-first? (unverified). If not, default to "Título (A-Z)".
- Q4 Does `/api/library/[id]/cover` return a full-size image? If yes, thumbs of 40px download too much; a backend size parameter would be needed.
- Q5 Is the 1000-track cap for Albums/Artists acceptable for your library size?

## 11. Resolutions (orchestrator, verified in code 2026-11-16)
- Q1 Signal: `POST /api/download-with-progress` answers HTTP 200 with `status: "ready"`, `files`, `job_id` when the backend lookup found the song (`app/api/download-with-progress/route.ts:26-36`, consumed at `src/hooks/use-download-progress.ts:134`). That branch IS the "already exists" state: expose it as a boolean `reused` from the hook. The backend returns no track id, and the API stays unchanged, so `src/lib/library-match.ts` maps the reused file name to a track: strip the extension, normalize (lowercase, trim, collapse spaces), and accept a track only when exactly ONE library track matches `"<artist> - <title>"` or `<title>` exactly. One match -> "Reproducir ahora" enabled. Zero or several -> no play button; "Ver en la biblioteca" (search prefilled with the stem) and "Descargar archivo" remain. Never a fuzzy guess.
- Q2 Prefill the search (chosen). Row highlight deferred.
- Q3 The API lists newest first (`ORDER BY mtime DESC`, snapLoad-API `app/repositories.py:943`): default sort "Recientes" = API order.
- Q4 Covers are full-size JPEG, cached one day (`snapLoad-API app/routes/library.py:167-185`). Accepted for this iteration with `loading="lazy"`, `decoding="async"` and fixed width/height; a size parameter is deferred (backend change).
- Q5 Cap of 1000 tracks for grouped views accepted; when `total` exceeds the loaded count the grid shows a visible note.
- Tests live in `tests/*.test.mjs` (e.g. `tests/library-view.test.mjs`), run with `npm test`.
