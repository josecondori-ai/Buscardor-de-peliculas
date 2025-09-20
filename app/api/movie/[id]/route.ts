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

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params
    const { searchParams } = new URL(request.url)
    const lang = searchParams.get("lang") || "es-ES"

    if (!id) {
      return NextResponse.json({ error: "Movie ID is required" }, { status: 400 })
    }

    if (!id) {
      return NextResponse.json({ error: "Movie ID is required" }, { status: 400 })
    }

    if (!TMDB_API_KEY) {
      return NextResponse.json({ error: "TMDB API key not configured" }, { status: 500 })
    }

    const tmdbUrl = `${TMDB_BASE_URL}/movie/${id}?api_key=${TMDB_API_KEY}&language=${encodeURIComponent(lang)}`

    console.log("Fetching movie details from TMDB:", tmdbUrl.replace(TMDB_API_KEY, "[API_KEY]"))

    const response = await fetchWithRetry(tmdbUrl)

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

      if (response.status === 404) {
        return NextResponse.json({ error: "Movie not found" }, { status: 404 })
      }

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

    // Ensure required fields exist
    if (!data.id || !data.title) {
      console.error("Missing required fields in TMDB response:", data)
      return NextResponse.json({ error: "Incomplete movie data" }, { status: 500 })
    }

    const res = NextResponse.json(data)
    // Detalles cambian poco: cache 24h en CDN, permitir stale 7d
    res.headers.set("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800")
    return res
  } catch (error) {
    console.error("Movie details API error:", error)
    return NextResponse.json(
      {
        error: "Failed to fetch movie details",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}
