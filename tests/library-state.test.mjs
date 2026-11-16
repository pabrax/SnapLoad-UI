// Pure state logic behind the library toolbar (Node runs the .ts directly).
import test from "node:test"
import assert from "node:assert/strict"
import { GROUP_VIEW_CAP, summaryLabel, visibleTracks, shouldAutoLoad, loadProgressLabel } from "../src/lib/library-state.ts"

const track = (id, over = {}) => ({ id, title: id, artist: null, album: null, duration_s: 100, has_cover: false, kept: false, size_bytes: 1, ...over })

test("summary pluralizes and omits zero bytes", () => {
  assert.equal(summaryLabel(128, 612 * 1024 * 1024), "128 canciones · 612.0 MB conservadas")
  assert.equal(summaryLabel(1, 2048), "1 canción · 2.0 KB conservadas")
  assert.equal(summaryLabel(0, 0), "0 canciones")
  assert.equal(summaryLabel(5, 0), "5 canciones")
})

test("visibleTracks filters by album and by the unknown group, then sorts", () => {
  const tracks = [track("b", { album: "X" }), track("a", { album: "x" }), track("c"), track("d", { album: "Y" })]
  assert.deepEqual(visibleTracks(tracks, "title", { by: "album", key: "album:x" }).map((t) => t.id), ["a", "b"])
  assert.deepEqual(visibleTracks(tracks, "recent", { by: "album", key: "album:" }).map((t) => t.id), ["c"])
  assert.deepEqual(visibleTracks(tracks, "recent", null).map((t) => t.id), ["b", "a", "c", "d"])
})

test("auto load only for group views below the cap", () => {
  assert.equal(shouldAutoLoad("songs", 0, 500), false)
  assert.equal(shouldAutoLoad("albums", 50, 420), true)
  assert.equal(shouldAutoLoad("artists", 420, 420), false)
  assert.equal(shouldAutoLoad("albums", GROUP_VIEW_CAP - 1, 5000), true)
  assert.equal(shouldAutoLoad("albums", GROUP_VIEW_CAP, 5000), false)
})

test("progress label around the cap", () => {
  assert.equal(loadProgressLabel(150, 420), "Cargando 150 de 420…")
  assert.equal(loadProgressLabel(420, 420), null)
  assert.equal(loadProgressLabel(500, 5000), "Cargando 500 de 1000…")
  assert.equal(loadProgressLabel(GROUP_VIEW_CAP, 5000), "Mostrando los primeros 1000")
  assert.equal(loadProgressLabel(GROUP_VIEW_CAP, GROUP_VIEW_CAP), null)
})
