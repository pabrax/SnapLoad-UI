// Display formatting of library rows (Node runs the .ts directly).
import test from "node:test"
import assert from "node:assert/strict"
import { formatDuration, formatBytes, trackRow, qualityLabel, duplicateIds } from "../src/lib/library-view.ts"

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
