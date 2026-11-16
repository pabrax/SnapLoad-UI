// Pure state logic behind the library toolbar (Node runs the .ts directly).
import test from "node:test"
import assert from "node:assert/strict"
import { GROUP_VIEW_CAP, summaryLabel, visibleTracks, shouldAutoLoad, loadProgressLabel, applyKeep, nextRadioIndex } from "../src/lib/library-state.ts"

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

test("applyKeep toggles on and off and moves the kept total", () => {
  const tracks = [track("a", { size_bytes: 10 }), track("b", { kept: true, size_bytes: 4 })]
  const on = applyKeep(tracks, 4, "a", true)
  assert.deepEqual(on.tracks.map((t) => t.kept), [true, true])
  assert.equal(on.keptBytes, 14)
  const off = applyKeep(tracks, 4, "b", false)
  assert.deepEqual(off.tracks.map((t) => t.kept), [false, false])
  assert.equal(off.keptBytes, 0)
})

test("applyKeep applied twice with the same value changes the total once", () => {
  const first = applyKeep([track("a", { size_bytes: 10 })], 0, "a", true)
  const second = applyKeep(first.tracks, first.keptBytes, "a", true)
  assert.equal(second.keptBytes, 10)
})

test("applyKeep ignores unknown ids, never goes negative and does not mutate", () => {
  const tracks = [track("a", { kept: true, size_bytes: 10 })]
  const snapshot = JSON.stringify(tracks)
  const unknown = applyKeep(tracks, 7, "zzz", true)
  assert.equal(unknown.keptBytes, 7)
  assert.deepEqual(unknown.tracks, tracks)
  assert.equal(applyKeep(tracks, 3, "a", false).keptBytes, 0)
  assert.equal(JSON.stringify(tracks), snapshot)
})

test("nextRadioIndex follows the WAI-ARIA radio keys and wraps", () => {
  assert.equal(nextRadioIndex("ArrowRight", 2, 3), 0)
  assert.equal(nextRadioIndex("ArrowDown", 0, 3), 1)
  assert.equal(nextRadioIndex("ArrowLeft", 0, 3), 2)
  assert.equal(nextRadioIndex("ArrowUp", 1, 3), 0)
  assert.equal(nextRadioIndex("Home", 2, 3), 0)
  assert.equal(nextRadioIndex("End", 0, 3), 2)
  assert.equal(nextRadioIndex("Enter", 0, 3), null)
})
