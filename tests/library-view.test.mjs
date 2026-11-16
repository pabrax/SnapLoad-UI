// Display formatting of library rows (Node runs the .ts directly).
import test from "node:test"
import assert from "node:assert/strict"
import { formatDuration, formatBytes, trackRow, qualityLabel, duplicateIds, sortTracks, groupTracks } from "../src/lib/library-view.ts"

test("durations render as m:ss and h:mm:ss", () => {
  assert.equal(formatDuration(0), "0:00")
  assert.equal(formatDuration(5), "0:05")
  assert.equal(formatDuration(61.9), "1:01")
  assert.equal(formatDuration(3599), "59:59")
  assert.equal(formatDuration(3661), "1:01:01")
})

test("unknown or invalid durations render as a dash", () => {
  for (const bad of [null, undefined, NaN, -1, Infinity]) assert.equal(formatDuration(bad), "–")
})

test("sizes are human readable", () => {
  assert.equal(formatBytes(0), "0 B")
  assert.equal(formatBytes(512), "512 B")
  assert.equal(formatBytes(1536), "1.5 KB")
  assert.equal(formatBytes(10_000_000), "9.5 MB")
  assert.equal(formatBytes(5 * 1024 ** 3), "5.0 GB")
})

test("row_view_model_has_title_artist_duration", () => {
  const row = trackRow({ id: "0123456789abcdef", title: "Song", artist: "Band", album: "LP", duration_s: 215, format: "mp3", size_bytes: 1, has_cover: true, kept: true })

  assert.deepEqual(row, {
    id: "0123456789abcdef",
    title: "Song",
    artist: "Band",
    duration: "3:35",
    coverUrl: "/api/library/0123456789abcdef/cover",
    kept: true,
    label: "Song – Band",
    quality: "MP3",
    qualityNote: null,
  })
})

test("rows fall back for missing tags and covers", () => {
  const row = trackRow({ id: "0123456789abcdef", title: null, artist: null, album: null, duration_s: null, format: "wav", size_bytes: 1, has_cover: false, kept: false })

  assert.equal(row.title, "Sin título")
  assert.equal(row.artist, "Artista desconocido")
  assert.equal(row.duration, "–")
  assert.equal(row.coverUrl, null)
  assert.equal(row.label, "Sin título")
})

test("each library format maps to a MIME type for canPlayType", async () => {
  const { mimeForFormat } = await import("../src/lib/library-view.ts")
  assert.equal(mimeForFormat("mp3"), "audio/mpeg")
  assert.equal(mimeForFormat("m4a"), "audio/mp4")
  assert.equal(mimeForFormat("ogg"), "audio/ogg; codecs=vorbis")
  assert.equal(mimeForFormat("opus"), "audio/ogg; codecs=opus")
  assert.equal(mimeForFormat("flac"), "audio/flac")
  assert.equal(mimeForFormat("wav"), "audio/wav")
  assert.equal(mimeForFormat("MP3"), "audio/mpeg")
  assert.equal(mimeForFormat(null), null)
  assert.equal(mimeForFormat("xyz"), null)
})

const base = { id: "0123456789abcdef", title: "T", artist: "A", album: null, duration_s: 1, format: "mp3", size_bytes: 1, has_cover: false, kept: false }

test("quality label shows codec and bitrate for lossy audio", () => {
  assert.equal(qualityLabel({ ...base, codec: "mp3", bitrate_kbps: 320 }), "MP3 · 320 kbps")
  assert.equal(qualityLabel({ ...base, codec: "opus", bitrate_kbps: 131 }), "OPUS · 131 kbps")
  assert.equal(qualityLabel({ ...base, codec: "aac", bitrate_kbps: 129, format: "m4a" }), "AAC · 129 kbps")
})

test("quality label omits the bitrate for lossless codecs", () => {
  for (const codec of ["flac", "alac", "pcm_s16le"]) {
    assert.equal(qualityLabel({ ...base, codec, bitrate_kbps: 900 }), codec.split("_")[0].toUpperCase())
  }
})

test("quality label falls back to the format and then to null", () => {
  assert.equal(qualityLabel({ ...base, format: "ogg" }), "OGG")
  assert.equal(qualityLabel({ ...base, format: null }), null)
  assert.equal(qualityLabel({ ...base, codec: "mp3", bitrate_kbps: null }), "MP3")
})

test("rows carry the quality label and the honest note", () => {
  const row = trackRow({ ...base, codec: "flac", quality_note: "Lossless container from a lossy source" })
  assert.equal(row.quality, "FLAC")
  assert.equal(row.qualityNote, "Lossless container from a lossy source")
})

test("duplicateIds collects every track of every group", () => {
  const a = { ...base, id: "a" }, b = { ...base, id: "b" }, c = { ...base, id: "c" }
  assert.deepEqual([...duplicateIds([[a, b], [c, { ...base, id: "d" }]])].sort(), ["a", "b", "c", "d"])
  assert.equal(duplicateIds([]).size, 0)
})

const t = (id, fields) => ({ ...base, id, ...fields })
const ids = (tracks) => tracks.map((x) => x.id)

test("sortTracks recent keeps the input order and returns a new array", () => {
  const input = [t("b", { title: "B" }), t("a", { title: "A" })]
  const out = sortTracks(input, "recent")
  assert.deepEqual(ids(out), ["b", "a"])
  assert.notEqual(out, input)
  assert.deepEqual(sortTracks([], "title"), [])
})

test("sortTracks title is case-insensitive, accent-aware, nulls last, and does not mutate", () => {
  const input = [t("n", { title: null }), t("z", { title: "zeta" }), t("a", { title: "Álamo" }), t("b", { title: "beta" })]
  const copy = [...input]
  assert.deepEqual(ids(sortTracks(input, "title")), ["a", "b", "z", "n"])
  assert.deepEqual(input, copy)
})

test("sortTracks artist breaks ties by title then original order", () => {
  const input = [
    t("n", { artist: null, title: "A" }),
    t("1", { artist: "Band", title: "B" }),
    t("2", { artist: "band", title: "A" }),
    t("3", { artist: "Band", title: "A" }),
  ]
  assert.deepEqual(ids(sortTracks(input, "artist")), ["2", "3", "1", "n"])
})

test("sortTracks duration is shortest first, null last, stable", () => {
  const input = [t("n", { duration_s: null }), t("l", { duration_s: 300 }), t("s1", { duration_s: 10 }), t("s2", { duration_s: 10 })]
  assert.deepEqual(ids(sortTracks(input, "duration")), ["s1", "s2", "l", "n"])
})

test("groupTracks by album groups case-insensitively with the unknown group last", () => {
  const input = [
    t("1", { album: "Zeta", artist: "X" }),
    t("2", { album: null, artist: "X" }),
    t("3", { album: " alfa ", artist: "X", has_cover: true }),
    t("4", { album: "ZETA", artist: "Y" }),
    t("5", { album: "  ", artist: null }),
    t("6", { album: "Alfa", artist: "X", has_cover: true }),
  ]
  const groups = groupTracks(input, "album")
  assert.deepEqual(groups.map((g) => g.key), ["album:alfa", "album:zeta", "album:"])
  assert.deepEqual(groups.map((g) => g.title), ["alfa", "Zeta", "Sin álbum"])
  assert.deepEqual(groups.map((g) => g.subtitle), ["X · 2 canciones", "Varios artistas · 2 canciones", "Varios artistas · 2 canciones"])
  assert.deepEqual(groups.map((g) => g.coverId), ["3", null, null])
  assert.deepEqual(ids(groups[1].tracks), ["1", "4"])
})

test("groupTracks album subtitle uses the singular for one track", () => {
  assert.equal(groupTracks([t("1", { album: "A", artist: "X" })], "album")[0].subtitle, "X · 1 canción")
})

test("groupTracks by artist puts unknown artists last", () => {
  const input = [t("1", { artist: null }), t("2", { artist: "beta" }), t("3", { artist: "Alfa" }), t("4", { artist: "BETA" })]
  const groups = groupTracks(input, "artist")
  assert.deepEqual(groups.map((g) => g.key), ["artist:alfa", "artist:beta", "artist:"])
  assert.deepEqual(groups.map((g) => g.title), ["Alfa", "beta", "Artista desconocido"])
  assert.deepEqual(groups.map((g) => g.subtitle), ["1 canción", "2 canciones", "1 canción"])
  assert.deepEqual(groupTracks([], "artist"), [])
})
