import { createRequire } from "module"
const require = createRequire("C:/Users/Laura/Documents/Pablo/proyectos/doctool/web/node_modules/")
const { chromium } = require("playwright-core")
const ROOT = "C:/Users/Laura/Documents/Pablo/proyectos/SnapLoad/snapLoad-UI/"
const LONG = "Artist Name feat. Another Very Long Collaborator - An Extremely Long Song Title That Keeps Going And Going (Official Remastered Audio 2024)_" + "x".repeat(60) + ".mp3"
const names = { short: "Artist - Song.mp3", long: LONG }
const b = await chromium.launch({ channel: "msedge" })
const out = []
for (const vp of [{ w: 1440, h: 900 }, { w: 390, h: 844 }])
for (const theme of ["dark", "light"])
for (const nm of ["short", "long"]) {
  const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, colorScheme: theme, acceptDownloads: true })
  await ctx.addInitScript(t => { try { localStorage.setItem("theme", t) } catch {} }, theme)
  const page = await ctx.newPage()
  const log = { reqs: [], console: [], downloads: 0 }
  page.on("console", m => { if (["error", "warning"].includes(m.type())) log.console.push(m.text().slice(0, 160)) })
  page.on("download", () => log.downloads++)
  const name = names[nm]
  await page.route("**/api/download-with-progress", r => r.request().postData()?.includes("playlist") ? r.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ job_id: "pl-1" }) }) : r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ message: "Reusado desde lookup", url: "x", source: "audio", files: ["/data/" + name], status: "ready", job_id: "job-123" }) }))
  await page.route("**/api/status/**", r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "pending" }) }))
  await page.route("**/api/info*", r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, metadata: { title: "Song", platform: "youtube" } }) }))
  await page.route("**/api/files/**", r => {
    const u = r.request().url(); log.reqs.push(u.replace(/^.*\/api/, "/api"))
    if (u.includes("/download/")) return r.fulfill({ status: 200, contentType: "audio/mpeg", headers: { "content-disposition": "attachment; filename=a.mp3" }, body: "ID3fake" })
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ files: [{ name, size_bytes: 4200000 }] }) })
  })
  await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" })
  await page.waitForTimeout(800)
  const tab = page.getByRole("tab", { name: /audio/i }).first()
  if (await tab.count()) await tab.click()
  await page.fill("#url", "https://www.youtube.com/watch?v=dQw4w9WgXcQ")
  await page.waitForTimeout(300)
  await page.locator("form button[type=submit]").click()
  await page.waitForSelector("[role=status]", { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(1500)
  const info = await page.evaluate(() => {
    const st = document.querySelector("[role=status]")
    const r = st?.getBoundingClientRect()
    const els = [...document.querySelectorAll("body *")].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + 1 || b.left < -1) }).map(e => e.tagName + "." + String(e.className).slice(0, 40)).slice(0, 5)
    const sub = st?.querySelector("p.text-sm")
    const cs = sub && getComputedStyle(sub)
    return {
      html: document.documentElement.className,
      statusText: st?.innerText, statusRect: r && { top: Math.round(r.top), bottom: Math.round(r.bottom) },
      scrollY, innerH: innerHeight, overflowX: document.documentElement.scrollWidth > innerWidth, offscreen: els,
      focus: document.activeElement?.tagName + ":" + (document.activeElement?.innerText || "").slice(0, 30),
      progressbars: document.querySelectorAll("[role=progressbar]").length,
      submitText: document.querySelector("form button[type=submit]")?.innerText,
      subColor: cs && cs.color, bodyBg: getComputedStyle(document.body).backgroundColor,
      titleColor: st && getComputedStyle(st.querySelector("p")).color,
      buttons: [...document.querySelectorAll("[role=status] a,[role=status] button")].map(x => x.innerText.trim()),
      statusCount: document.querySelectorAll("[role=status]").length,
    }
  })
  let stickyAfterPlaylist = null
  if (vp.w === 1440 && theme === "dark" && nm === "short") {
    await page.fill("#url", "https://www.youtube.com/playlist?list=PL1234567890")
    await page.waitForTimeout(300)
    await page.locator("form button[type=submit]").click()
    await page.waitForTimeout(1500)
    stickyAfterPlaylist = await page.evaluate(() => [...document.querySelectorAll("[role=status]")].some(e => e.innerText.includes("Ya estaba en tu biblioteca")))
  }
  const f = "qa/shots/existing-" + vp.w + "-" + theme + "-" + nm + ".png"
  await page.screenshot({ path: ROOT + f, fullPage: true })
  out.push({ vp: vp.w, theme, nm, f, ...log, info, ...(stickyAfterPlaylist === null ? {} : { stickyAfterPlaylist }) })
  await ctx.close()
}
await b.close()
console.log(JSON.stringify(out, null, 1))
if (out.some(o => o.stickyAfterPlaylist)) process.exit(1)
