"use client"

import { useState } from "react"
import SearchBar from "@/components/search-bar"
import MovieCard from "@/components/movie-card"
import MovieDetailsModal from "@/components/movie-details-modal"
import type { Movie } from "@/types/movie"

export default function HomePage() {
  const [movies, setMovies] = useState<Movie[]>([])
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lang = typeof navigator !== 'undefined' && navigator.language?.startsWith('es') ? 'es-ES' : 'en-US'
  let currentController: AbortController | null = null

  const handleSearch = async (query: string) => {
    if (!query.trim()) return

    setLoading(true)
    setError(null)

    try {
      // Cancelar la petición anterior si existiera
      if (currentController) {
        currentController.abort()
      }
      currentController = new AbortController()
      const response = await fetch(`/api/search?query=${encodeURIComponent(query)}&lang=${encodeURIComponent(lang)}`, {
        signal: currentController.signal,
      })
      const data = await response.json()

      if (!response.ok) {
        // Handle rate limiting specifically
        if (response.status === 429) {
          const retryAfter = data.retryAfter || "60"
          throw new Error(`Too many requests. Please wait ${retryAfter} seconds and try again.`)
        }

        throw new Error(data.error || "Failed to search movies")
      }

      setMovies(data.results || [])
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // Ignorar errores por cancelación
        return
      }
      setError(err instanceof Error ? err.message : "An error occurred")
      setMovies([])
    } finally {
      setLoading(false)
    }
  }

  const handleMovieSelect = (movie: Movie) => {
    setSelectedMovie(movie)
  }

  const handleCloseModal = () => {
    setSelectedMovie(null)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <header className="text-center mb-12">
          <h1 className="text-4xl md:text-6xl font-bold text-white mb-4">🎬 Buscador de películas</h1>
          <p className="text-lg md:text-xl text-slate-300 max-w-2xl mx-auto">
          Busca películas y obtén recomendaciones con IA adaptadas a tus gustos
          </p>
        </header>

        {/* Search Section */}
        <div className="max-w-2xl mx-auto mb-12">
          <SearchBar onSearch={handleSearch} loading={loading} />
        </div>

        {/* Error Message */}
        {error && (
          <div className="max-w-2xl mx-auto mb-8">
            <div
              className={`rounded-lg p-4 border ${
                error.includes("Too many requests")
                  ? "bg-yellow-500/10 border-yellow-500/20 text-yellow-400"
                  : "bg-red-500/10 border-red-500/20 text-red-400"
              }`}
            >
              <p className="text-center">{error}</p>
              {error.includes("Too many requests") && (
                <p className="text-center text-sm mt-2 opacity-75">
                  The movie database has rate limits. Please wait a moment before searching again.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-400"></div>
          </div>
        )}

        {/* Movies Grid */}
        {!loading && movies.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
            {movies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} onClick={() => handleMovieSelect(movie)} />
            ))}
          </div>
        )}

        {/* No Results */}
        {!loading && movies.length === 0 && !error && (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">🔍</div>
            <p className="text-slate-400 text-lg">Search for your favorite movies to get started</p>
          </div>
        )}

        {/* Movie Details Modal */}
        {selectedMovie && <MovieDetailsModal movie={selectedMovie} onClose={handleCloseModal} />}
      </div>
    </div>
  )
}
