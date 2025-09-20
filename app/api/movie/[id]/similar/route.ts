import { type NextRequest, NextResponse } from "next/server"

const TMDB_BASE_URL = "https://api.themoviedb.org/3"
const TMDB_API_KEY = process.env.TMDB_API_KEY

// Simple retry to be consistent with other handlers
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function fetchWithRetry(url: string, maxRetries = 3): Promise<Response> {
  let lastError: Error | null = null
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url)
      if (res.status === 429 && attempt < maxRetries) {
        const retryAfter = res.headers.get("retry-after")
        const waitTime = retryAfter ? Number.parseInt(retryAfter) * 1000 : Math.pow(2, attempt) * 1000
        await wait(waitTime)
        continue
      }
      return res
    } catch (e) {
      lastError = e instanceof Error ? e : new Error("Unknown error")
      if (attempt < maxRetries) {
        await wait(Math.pow(2, attempt) * 1000)
        continue
      }
    }
  }
  throw lastError || new Error("Max retries exceeded")
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params
    const { searchParams } = new URL(request.url)
    const lang = searchParams.get("lang") || "es-ES"

    if (!id) {
      return NextResponse.json({ error: "Movie ID is required" }, { status: 400 })
    }
    if (!TMDB_API_KEY) {
      return NextResponse.json({ error: "TMDB API key not configured" }, { status: 500 })
    }

    const url = `${TMDB_BASE_URL}/movie/${id}/similar?api_key=${TMDB_API_KEY}&language=${encodeURIComponent(lang)}&page=1`
    const res = await fetchWithRetry(url)
    if (!res.ok) {
      const text = await res.text()
      return NextResponse.json({ error: `TMDB error: ${res.status}`, details: text }, { status: 500 })
    }
    const data = await res.json()
    const out = NextResponse.json({ results: Array.isArray(data?.results) ? data.results : [] })
    // Similares también pueden cachearse bien: 12h
    out.headers.set("Cache-Control", "public, s-maxage=43200, stale-while-revalidate=604800")
    return out
  } catch (error) {
    console.error("Similar movies API error:", error)
    return NextResponse.json({ error: "Failed to fetch similar movies" }, { status: 500 })
  }
}



