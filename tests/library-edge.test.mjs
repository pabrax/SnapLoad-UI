// Edge cases for library view, state and match logic (independent QA).
import test from "node:test"
import assert from "node:assert/strict"
import { sortTracks, groupTracks } from "../src/lib/library-view.ts"
import { GROUP_VIEW_CAP, summaryLabel, visibleTracks, shouldAutoLoad, loadProgressLabel } from "../src/lib/library-state.ts"
import { fileStem, matchLibraryTrack } from "../src/lib/library-match.ts"

const t = (id, o = {}) => ({ id, title: id, artist: null, album: null, duration_s: 100, format: "mp3", size_bytes: 1, has_cover: false, kept: false, ...o })
const ids = (a) => a.map((x) => x.id)

// ---- sortTracks
test("sort title in es locale: accents sort with their base letter, ñ after n", () => {
  const input = [t("o", { title: "Ozono" }), t("ny", { title: "Ñandú" }), t("n", { title: "Nube" }), t("e", { title: "Éxito" }), t("f", { title: "Fuego" }), t("a", { title: "abrazo" })]
  assert.deepEqual(ids(sortTracks(input, "title")), ["a", "e", "f", "n", "ny", "o"])
})
test("sort title: names differing only by case/accents tie and keep input order", () => {
  const input = [t("2", { title: "cafe" }), t("1", { title: "Café" }), t("3", { title: "CAFE" })]
  assert.deepEqual(ids(sortTracks(input, "title")), ["2", "1", "3"])
})
test("sort artist: all-null artists fall back to title, then index", () => {
  const input = [t("x", { title: "B" }), t("y", { title: "A" }), t("z", { title: "A" })]
  assert.deepEqual(ids(sortTracks(input, "artist")), ["y", "z", "x"])
})
test("sort artist: null title with equal artist goes after titled one", () => {
  const input = [t("n", { artist: "A", title: null }), t("k", { artist: "A", title: "Z" })]
  assert.deepEqual(ids(sortTracks(input, "artist")), ["k", "n"])
})
test("sort duration: 0 is shortest and is not treated as null", () => {
  const input = [t("n", { duration_s: null }), t("a", { duration_s: 5 }), t("z", { duration_s: 0 })]
  assert.deepEqual(ids(sortTracks(input, "duration")), ["z", "a", "n"])
})
test("sort is stable with many equal keys and duplicate titles", () => {
  const input = Array.from({ length: 200 }, (_, i) => t(String(i), { title: "Same", duration_s: 7, artist: "Same" }))
  for (const key of ["title", "artist", "duration", "recent"]) assert.deepEqual(ids(sortTracks(input, key)), ids(input), key)
})
test("sort never mutates input or its items, returns a new array for every key", () => {
  const input = [t("b", { title: "b", duration_s: 9 }), t("a", { title: "a", duration_s: 1 }), t("n", { title: null, duration_s: null })]
  const before = structuredClone(input)
  for (const key of ["recent", "title", "artist", "duration"]) {
    const out = sortTracks(input, key)
    assert.notEqual(out, input)
    assert.deepEqual(input, before)
  }
  assert.deepEqual(sortTracks([], "duration"), [])
  assert.deepEqual(sortTracks([], "artist"), [])
})
test("sort all-null titles keeps input order", () => {
  const input = [t("2", { title: null }), t("1", { title: null })]
  assert.deepEqual(ids(sortTracks(input, "title")), ["2", "1"])
})

// ---- groupTracks
test("a real album named 'Sin álbum' does not collide with the unknown group", () => {
  const input = [t("1", { album: "Sin álbum" }), t("2", { album: null }), t("3", { album: "  " })]
  const g = groupTracks(input, "album")
  assert.deepEqual(g.map((x) => x.key), ["album:sin álbum", "album:"])
  assert.deepEqual(ids(g[0].tracks), ["1"])
  assert.deepEqual(ids(g[1].tracks), ["2", "3"])
  assert.equal(g[1].title, "Sin álbum")
})
test("unknown group is last even when first in input", () => {
  const input = [t("u"), t("a", { album: "AAA" }), t("z", { album: "Zzz" })]
  assert.deepEqual(groupTracks(input, "album").map((x) => x.key), ["album:aaa", "album:zzz", "album:"])
})
test("whitespace-only and all-null inputs produce a single unknown group", () => {
  const g = groupTracks([t("1", { album: " \t " }), t("2"), t("3", { album: "" })], "album")
  assert.equal(g.length, 1)
  assert.equal(g[0].key, "album:")
  assert.equal(g[0].subtitle, "Varios artistas · 3 canciones")
  assert.equal(g[0].coverId, null)
  const a = groupTracks([t("1"), t("2")], "artist")
  assert.deepEqual(a.map((x) => [x.key, x.title, x.subtitle]), [["artist:", "Artista desconocido", "2 canciones"]])
})
test("group title is the first spelling seen, trimmed; key is lowercased trimmed", () => {
  const g = groupTracks([t("1", { artist: "  Beyoncé " }), t("2", { artist: "BEYONCÉ" })], "artist")
  assert.equal(g.length, 1)
  assert.equal(g[0].title, "Beyoncé")
  assert.equal(g[0].key, "artist:beyoncé")
})
test("groups sort A-Z in es: accents and ñ", () => {
  const g = groupTracks([t("1", { artist: "Óscar" }), t("2", { artist: "Ñu" }), t("3", { artist: "Nora" }), t("4", { artist: "Zeta" }), t("5", { artist: "Abel" })], "artist")
  assert.deepEqual(g.map((x) => x.title), ["Abel", "Nora", "Ñu", "Óscar", "Zeta"])
})
test("album subtitle: shared artist, differing artists, null artist mixed with an artist", () => {
  const same = groupTracks([t("1", { album: "A", artist: "X" }), t("2", { album: "A", artist: "X" })], "album")[0]
  assert.equal(same.subtitle, "X · 2 canciones")
  const mixed = groupTracks([t("1", { album: "A", artist: "X" }), t("2", { album: "A", artist: null })], "album")[0]
  assert.equal(mixed.subtitle, "Varios artistas · 2 canciones")
  const none = groupTracks([t("1", { album: "A", artist: null })], "album")[0]
  assert.equal(none.subtitle, "Varios artistas · 1 canción")
})
test("coverId is the first track with a cover, not the first track; order kept inside group", () => {
  const g = groupTracks([t("1", { album: "A" }), t("2", { album: "A", has_cover: true }), t("3", { album: "A", has_cover: true })], "album")[0]
  assert.equal(g.coverId, "2")
  assert.deepEqual(ids(g.tracks), ["1", "2", "3"])
})
test("groupTracks does not mutate input and handles empty", () => {
  const input = [t("b", { album: "B" }), t("a", { album: "A" })]
  const before = structuredClone(input)
  groupTracks(input, "album")
  assert.deepEqual(input, before)
  assert.deepEqual(groupTracks([], "album"), [])
})

// ---- state
test("summaryLabel: singular, zero and small byte values", () => {
  assert.equal(summaryLabel(1, 0), "1 canción")
  assert.equal(summaryLabel(2, 1), "2 canciones · 1 B conservadas")
  assert.equal(summaryLabel(0, 1024), "0 canciones · 1.0 KB conservadas")
})
test("visibleTracks: unknown key or mismatched by yields empty; sorts within the group", () => {
  const tracks = [t("b", { album: "X", artist: "X" }), t("a", { album: "Y", artist: "X" })]
  assert.deepEqual(visibleTracks(tracks, "title", { by: "album", key: "album:nope" }), [])
  assert.deepEqual(visibleTracks(tracks, "title", { by: "album", key: "artist:x" }), [])
  assert.deepEqual(ids(visibleTracks(tracks, "title", { by: "artist", key: "artist:x" })), ["a", "b"])
  assert.deepEqual(visibleTracks([], "title", { by: "album", key: "album:" }), [])
})
test("visibleTracks: real 'Sin álbum' album and unknown group are separate filters", () => {
  const tracks = [t("r", { album: "Sin álbum" }), t("u")]
  assert.deepEqual(ids(visibleTracks(tracks, "recent", { by: "album", key: "album:sin álbum" })), ["r"])
  assert.deepEqual(ids(visibleTracks(tracks, "recent", { by: "album", key: "album:" })), ["u"])
})
test("cap boundaries 999/1000/1001 for shouldAutoLoad and loadProgressLabel", () => {
  assert.equal(GROUP_VIEW_CAP, 1000)
  assert.equal(shouldAutoLoad("albums", 999, 999), false)
  assert.equal(shouldAutoLoad("albums", 998, 999), true)
  assert.equal(shouldAutoLoad("albums", 999, 1000), true)
  assert.equal(shouldAutoLoad("albums", 1000, 1000), false)
  assert.equal(shouldAutoLoad("artists", 1000, 1001), false)
  assert.equal(shouldAutoLoad("artists", 999, 1001), true)
  assert.equal(loadProgressLabel(999, 1000), "Cargando 999 de 1000…")
  assert.equal(loadProgressLabel(1000, 1000), null)
  assert.equal(loadProgressLabel(999, 1001), "Cargando 999 de 1000…")
  assert.equal(loadProgressLabel(1000, 1001), "Mostrando los primeros 1000")
  assert.equal(loadProgressLabel(1001, 1001), "Mostrando los primeros 1000")
  assert.equal(loadProgressLabel(1500, 5000), "Mostrando los primeros 1000")
  assert.equal(loadProgressLabel(999, 999), null)
})
test("total 0 and songs view never load or show progress", () => {
  for (const v of ["songs", "albums", "artists"]) assert.equal(shouldAutoLoad(v, 0, 0), false)
  assert.equal(loadProgressLabel(0, 0), null)
  assert.equal(shouldAutoLoad("songs", 0, 5000), false)
})
test("negative or NaN totals never trigger loading or a progress label", () => {
  assert.equal(shouldAutoLoad("albums", 0, -5), false)
  assert.equal(shouldAutoLoad("albums", 0, NaN), false)
  assert.equal(loadProgressLabel(0, -5), null)
  assert.equal(loadProgressLabel(0, NaN), null)
})

// ---- match
test("fileStem: several dots, no extension, trailing spaces, Windows/mixed paths", () => {
  assert.equal(fileStem("A. B - Song v2.0.mp3"), "A. B - Song v2.0")
  assert.equal(fileStem("Song"), "Song")
  assert.equal(fileStem("Song.mp3   "), "Song")
  assert.equal(fileStem("C:\\a.b\\c d\\Song.mp3"), "Song")
  assert.equal(fileStem("C:\\a/b\\Song.flac"), "Song")
  assert.equal(fileStem("/dir.with.dots/Song"), "Song")
  assert.equal(fileStem(""), "")
  assert.equal(fileStem("/data/"), "")
})
test("dash inside the title still matches by artist - title and by title", () => {
  const tracks = [t("a", { title: "Song - Live", artist: "Band" })]
  assert.equal(matchLibraryTrack("Band - Song - Live.mp3", tracks)?.id, "a")
  assert.equal(matchLibraryTrack("Song - Live.mp3", tracks)?.id, "a")
  assert.equal(matchLibraryTrack("Song.mp3", tracks), null)
})
test("a title equal to another track's 'artist - title' is ambiguous -> null", () => {
  const tracks = [t("a", { title: "Band - Song", artist: null }), t("b", { title: "Song", artist: "Band" })]
  assert.equal(matchLibraryTrack("Band - Song.mp3", tracks), null)
})
test("never fuzzy: partial, prefix and extra-word names do not match", () => {
  const tracks = [t("a", { title: "Song", artist: "Band" })]
  for (const f of ["Songs.mp3", "Son.mp3", "Band - Song (Live).mp3", "Band-Song.mp3", "Song Band.mp3"]) assert.equal(matchLibraryTrack(f, tracks), null, f)
})
test("duplicates are ambiguous; windows path, case and spaces match once", () => {
  assert.equal(matchLibraryTrack("Song.mp3", [t("a", { title: "Song" }), t("b", { title: "Song" })]), null)
  assert.equal(matchLibraryTrack("D:\\x\\BAND  -  SONG.MP3", [t("a", { title: "Song", artist: "Band" })])?.id, "a")
  assert.equal(matchLibraryTrack("  Band - Song .mp3", [t("a", { title: "Song", artist: "Band" })])?.id, "a")
})
test("empty stem never matches blank titles", () => {
  assert.equal(matchLibraryTrack("/data/", [t("a", { title: "" }), t("b", { title: "  " })]), null)
  assert.equal(matchLibraryTrack(".mp3", [t("a", { title: "" })]), null)
})
