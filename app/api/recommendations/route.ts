import { type NextRequest, NextResponse } from "next/server"
import { generateText } from "ai"
import { openai } from "@ai-sdk/openai"
import { z } from "zod"

const TMDB_BASE_URL = "https://api.themoviedb.org/3"
const TMDB_API_KEY = process.env.TMDB_API_KEY

const RecommendationSchema = z.array(
  z.object({
    title: z.string().min(1),
    reason: z.string().min(1),
  }),
)

async function getSimilarFromTmdb(movieId: number, lang = "es-ES") {
  if (!TMDB_API_KEY) return []
  const url = `${TMDB_BASE_URL}/movie/${movieId}/similar?api_key=${TMDB_API_KEY}&language=${encodeURIComponent(lang)}&page=1`
  const res = await fetch(url, { next: { revalidate: 43200 } })
  if (!res.ok) return []
  const data = await res.json()
  const results = Array.isArray(data?.results) ? data.results : []
  return results.slice(0, 5).map((m: any) => ({
    title: m.title || m.original_title || "",
    reason: "Similar por temática o audiencia según TMDB.",
  }))
}

async function getSimilarFromTmdbByTitle(title: string, lang = "es-ES") {
  if (!TMDB_API_KEY || !title) return []
  const searchUrl = `${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&language=${encodeURIComponent(lang)}&query=${encodeURIComponent(
    title,
  )}&page=1&include_adult=false`
  const searchRes = await fetch(searchUrl, { next: { revalidate: 43200 } })
  if (!searchRes.ok) return []
  const searchData = await searchRes.json()
  const first = Array.isArray(searchData?.results) && searchData.results.length > 0 ? searchData.results[0] : null
  if (!first?.id) return []
  return getSimilarFromTmdb(first.id, lang)
}

export async function POST(request: NextRequest) {
  try {
    const { title, overview, genres, lang, movieId } = await request.json()
    const language: string = lang || 'es'

    if (!title) {
      return NextResponse.json({ error: "Movie title is required" }, { status: 400 })
    }

    const prompt = `En base a la película "${title}"${overview ? ` con la sinopsis: ${overview}` : ""}${
      genres ? ` en los géneros: ${genres.join(", ")}` : ""
    }, recomienda 5 películas similares que puedan gustar al espectador.

Para cada recomendación, proporciona:
1. El título de la película
2. Una breve razón de similitud (1-2 frases)

Responde estrictamente en ${language} en el formato JSON siguiente, usando los campos "title" y "reason":
[
  {
    "title": "Nombre de la película",
    "reason": "Breve explicación de la similitud."
  }
]`

    const openaiKey = process.env.OPENAI_API_KEY

    if (!openaiKey) {
      const langCode = language === 'es' ? 'es-ES' : 'en-US'
      const fallback = typeof movieId === 'number'
        ? await getSimilarFromTmdb(movieId, langCode)
        : await getSimilarFromTmdbByTitle(title, langCode)
      const out = NextResponse.json({ recommendations: fallback, source: 'tmdb' })
      out.headers.set("Cache-Control", "public, s-maxage=43200, stale-while-revalidate=604800")
      return out
    }

    try {
      const { text } = await generateText({
        model: openai("gpt-4o-mini"),
        prompt,
        temperature: 0.4,
        maxRetries: 0,
      })

      const fenced = text.match(/```(?:json)?\n([\s\S]*?)```/)
      const raw = fenced ? fenced[1] : text

      let parsed: unknown
      try {
        parsed = JSON.parse(raw)
      } catch {
        const langCode = language === 'es' ? 'es-ES' : 'en-US'
        const fallback = typeof movieId === 'number'
          ? await getSimilarFromTmdb(movieId, langCode)
          : await getSimilarFromTmdbByTitle(title, langCode)
        const out = NextResponse.json({ recommendations: fallback, source: 'tmdb' })
        out.headers.set("Cache-Control", "public, s-maxage=43200, stale-while-revalidate=604800")
        return out
      }

      const validated = RecommendationSchema.safeParse(parsed)
      if (!validated.success) {
        const langCode = language === 'es' ? 'es-ES' : 'en-US'
        const fallback = typeof movieId === 'number'
          ? await getSimilarFromTmdb(movieId, langCode)
          : await getSimilarFromTmdbByTitle(title, langCode)
        const out = NextResponse.json({ recommendations: fallback, source: 'tmdb' })
        out.headers.set("Cache-Control", "public, s-maxage=43200, stale-while-revalidate=604800")
        return out
      }

      return NextResponse.json({ recommendations: validated.data, source: 'ai' })
    } catch (aiError) {
      // Cualquier error de OpenAI (incluye cuota insuficiente) -> fallback TMDB
      const langCode = language === 'es' ? 'es-ES' : 'en-US'
      const fallback = typeof movieId === 'number'
        ? await getSimilarFromTmdb(movieId, langCode)
        : await getSimilarFromTmdbByTitle(title, langCode)
      const out = NextResponse.json({ recommendations: fallback, source: 'tmdb' })
      out.headers.set("Cache-Control", "public, s-maxage=43200, stale-while-revalidate=604800")
      return out
    }
  } catch (error) {
    console.error("Recommendations API error:", error)
    return NextResponse.json({ error: "Failed to generate recommendations", recommendations: [] })
  }
}
