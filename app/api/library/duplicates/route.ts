import { NextResponse } from "next/server"
import { backendUrl } from "@/src/lib/backend"

export const dynamic = "force-dynamic"

// Groups of tracks that look like the same song. Informational only: the backend never deletes anything here.
export async function GET() {
  try {
    const res = await fetch(backendUrl("/library/duplicates"), { cache: "no-store" })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return NextResponse.json({ error: data.detail || data.error || "Error listing duplicates" }, { status: res.status })
    return NextResponse.json(data)
  } catch (e) {
    console.error("[API] Library duplicates proxy error", e)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
