import { type NextRequest, NextResponse } from "next/server"

const TMDB_BASE_URL = "https://api.themoviedb.org/3"
const TMDB_API_KEY = process.env.TMDB_API_KEY

// Helper function to wait for a specified time
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// Helper function to make API request with retry logic
async function fetchWithRetry(url: string, maxRetries = 3): Promise<Response> {
  let lastError: Error | null = null

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url)

      // If rate limited, wait and retry
      if (response.status === 429) {
        const retryAfter = response.headers.get("retry-after")
        const waitTime = retryAfter ? Number.parseInt(retryAfter) * 1000 : Math.pow(2, attempt) * 1000

        console.log(`Rate limited. Waiting ${waitTime}ms before retry ${attempt}/${maxRetries}`)

        if (attempt < maxRetries) {
          await wait(waitTime)
          continue
        }
      }

      return response
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Unknown error")

      if (attempt < maxRetries) {
        const waitTime = Math.pow(2, attempt) * 1000
        console.log(`Request failed. Waiting ${waitTime}ms before retry ${attempt}/${maxRetries}`)
        await wait(waitTime)
        continue
      }
    }
  }

  throw lastError || new Error("Max retries exceeded")
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get("query")
    const lang = searchParams.get("lang") || "es-ES"

    if (!query) {
      return NextResponse.json({ error: "Query parameter is required" }, { status: 400 })
    }

    if (!TMDB_API_KEY) {
      return NextResponse.json({ error: "TMDB API key not configured" }, { status: 500 })
    }

    const tmdbUrl = `${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(
      query,
    )}&include_adult=false&language=${encodeURIComponent(lang)}&page=1`

    console.log("Fetching from TMDB:", tmdbUrl.replace(TMDB_API_KEY, "[API_KEY]"))

    const response = await fetchWithRetry(tmdbUrl + (tmdbUrl.includes("?") ? "&" : "?") + new URLSearchParams({
      // Cache CDN/edge durante 10 minutos (600s) y permite servir stale
      // Nota: El caching real lo manejamos en el lado de Next con headers abajo
    }).toString())

    // Handle rate limiting specifically
    if (response.status === 429) {
      return NextResponse.json(
        {
          error: "Too many requests. Please wait a moment and try again.",
          retryAfter: response.headers.get("retry-after") || "60",
        },
        { status: 429 },
      )
    }

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`TMDB API error: ${response.status} - ${errorText}`)

      // Handle specific error codes
      if (response.status === 401) {
        return NextResponse.json({ error: "Invalid API key" }, { status: 500 })
      }

      if (response.status >= 500) {
        return NextResponse.json({ error: "Movie database is temporarily unavailable" }, { status: 503 })
      }

      return NextResponse.json({ error: `Movie database error: ${response.status}` }, { status: 500 })
    }

    const contentType = response.headers.get("content-type")
    if (!contentType || !contentType.includes("application/json")) {
      const responseText = await response.text()
      console.error("TMDB API returned non-JSON response:", responseText)
      return NextResponse.json({ error: "Invalid response from movie database" }, { status: 500 })
    }

    let data
    try {
      data = await response.json()
    } catch (parseError) {
      console.error("Failed to parse TMDB response:", parseError)
      return NextResponse.json({ error: "Invalid response format from movie database" }, { status: 500 })
    }

    // Validate the response structure
    if (!data || typeof data !== "object") {
      console.error("Invalid data structure from TMDB:", data)
      return NextResponse.json({ error: "Invalid data from movie database" }, { status: 500 })
    }

    const res = NextResponse.json({
      results: data.results || [],
      total_results: data.total_results || 0,
      total_pages: data.total_pages || 0,
    })
    // Cache del lado de navegador/CDN por 300s y stale-while-revalidate 1h
    res.headers.set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=3600")
    return res
  } catch (error) {
    console.error("Search API error:", error)
    return NextResponse.json(
      {
        error: "Failed to search movies",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}
