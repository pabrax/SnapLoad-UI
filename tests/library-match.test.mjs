// Matching a produced file name against library tracks (Node runs the .ts directly).
import test from "node:test"
import assert from "node:assert/strict"
import { fileStem, matchLibraryTrack, matchWithinPage } from "../src/lib/library-match.ts"

const track = (id, title, artist) => ({ id, title, artist, album: null, duration_s: 100, format: "mp3", size_bytes: 1, has_cover: false, kept: false })

test("fileStem drops directories and extension", () => {
  assert.equal(fileStem("/data/Artist - Song.mp3"), "Artist - Song")
  assert.equal(fileStem("C:\\music\\Artist - Song.flac"), "Artist - Song")
  assert.equal(fileStem("  Plain name  "), "Plain name")
})

test("matches artist - title exactly", () => {
  const tracks = [track("a", "Song", "Artist"), track("b", "Other", "Artist")]
  assert.equal(matchLibraryTrack("/data/Artist - Song.mp3", tracks)?.id, "a")
})

test("matches title only", () => {
  assert.equal(matchLibraryTrack("Song.mp3", [track("a", "Song", "Artist")])?.id, "a")
})

test("ignores case and extra spaces", () => {
  assert.equal(matchLibraryTrack("ARTIST   -  song.mp3", [track("a", "Song", "Artist")])?.id, "a")
})

test("two candidates give null", () => {
  assert.equal(matchLibraryTrack("Song.mp3", [track("a", "Song", "X"), track("b", "Song", "Y")]), null)
})

test("no candidates give null", () => {
  assert.equal(matchLibraryTrack("Song.mp3", [track("a", "Another", "X")]), null)
  assert.equal(matchLibraryTrack("Song.mp3", []), null)
})

test("tracks without title or artist are ignored", () => {
  assert.equal(matchLibraryTrack("Song.mp3", [track("a", null, null), track("b", null, "Song")]), null)
  assert.equal(matchLibraryTrack("Artist - Song.mp3", [track("a", "Song", null), track("b", "Song", "Artist")])?.id, "b")
})

test("matchWithinPage matches when the page holds every result", () => {
  assert.equal(matchWithinPage("Song.mp3", [track("a", "Song", "Artist")], 1)?.id, "a")
})

test("matchWithinPage gives null when more results exist than the page holds", () => {
  assert.equal(matchWithinPage("Song.mp3", [track("a", "Song", "Artist")], 21), null)
})
