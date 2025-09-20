"use client"

import { useState, useEffect } from "react"
import { X, Star, Calendar, Clock } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { Movie, MovieDetails, Recommendation } from "@/types/movie"
import RecommendationList from "./recommendation-list"
import Image from "next/image"

interface MovieDetailsModalProps {
  movie: Movie
  onClose: () => void
}

export default function MovieDetailsModal({ movie, onClose }: MovieDetailsModalProps) {
  const [movieDetails, setMovieDetails] = useState<MovieDetails | null>(null)
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
  const [loadingDetails, setLoadingDetails] = useState(true)
  const [loadingRecommendations, setLoadingRecommendations] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const lang = typeof navigator !== 'undefined' && navigator.language?.startsWith('es') ? 'es-ES' : 'en-US'

  useEffect(() => {
    const fetchMovieDetails = async () => {
      try {
        const response = await fetch(`/api/movie/${movie.id}?lang=${encodeURIComponent(lang)}`)
        if (!response.ok) throw new Error("Failed to fetch movie details")
        const data = await response.json()
        setMovieDetails(data)
      } catch (err) {
        setError("Failed to load movie details")
      } finally {
        setLoadingDetails(false)
      }
    }

    const fetchRecommendations = async () => {
      try {
        const response = await fetch("/api/recommendations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: movie.title,
            overview: movie.overview,
            genres: movieDetails?.genres?.map((g) => g.name) || [],
            lang: lang.startsWith('es') ? 'es' : 'en',
            movieId: movie.id,
          }),
        })
        if (!response.ok) throw new Error("Failed to fetch recommendations")
        const data = await response.json()
        if ((!data.recommendations || data.recommendations.length === 0) && movie.id) {
          // Fallback a TMDB similares
          const simRes = await fetch(`/api/movie/${movie.id}/similar?lang=${encodeURIComponent(lang)}`)
          if (simRes.ok) {
            const simData = await simRes.json()
            const mapped = (simData.results || []).slice(0, 5).map((m: any) => ({
              title: m.title,
              reason: "Similar por temática o audiencia (TMDB)",
            }))
            setRecommendations(mapped)
            return
          }
        }
        setRecommendations(data.recommendations || [])
      } catch (err) {
        console.error("Failed to load recommendations:", err)
        setRecommendations([])
      } finally {
        setLoadingRecommendations(false)
      }
    }

    fetchMovieDetails()
    fetchRecommendations()
  }, [movie.id, movie.title, movie.overview, movieDetails?.genres])

  const backdropUrl = movie.backdrop_path
    ? `https://image.tmdb.org/t/p/w1280${movie.backdrop_path}`
    : "/placeholder.svg?height=720&width=1280"

  const posterUrl = movie.poster_path
    ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
    : "/placeholder.svg?height=750&width=500"

  const releaseYear = movie.release_date ? new Date(movie.release_date).getFullYear() : "N/A"
  const rating = movie.vote_average ? movie.vote_average.toFixed(1) : "N/A"
  const runtime = movieDetails?.runtime ? `${movieDetails.runtime} min` : "N/A"

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-slate-900 rounded-2xl overflow-hidden shadow-2xl">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 bg-black/50 hover:bg-black/70 rounded-full text-white transition-colors"
          aria-label="Close modal"
        >
          <X className="h-6 w-6" />
        </button>

        <div className="overflow-y-auto max-h-[90vh]">
          {/* Hero Section */}
          <div className="relative h-64 md:h-80">
            <Image
              src={backdropUrl || "/placeholder.svg"}
              alt={`${movie.title} backdrop`}
              fill
              className="object-cover"
              priority
              sizes="100vw"
              placeholder="blur"
              blurDataURL="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0nMTI4MCcgaGVpZ2h0PSc3MjAnIHhtbG5zPSdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2Zyc+PHJlY3Qgd2lkdGg9JzEyODAnIGhlaWdodD0nNzIwJyBmaWxsPScjYjRiNGE0Jy8+PC9zdmc+"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/50 to-transparent" />

            <div className="absolute bottom-6 left-6 right-6">
              <div className="flex flex-col md:flex-row gap-6">
                <div className="relative w-32 h-48 md:w-40 md:h-60">
                  <Image
                    src={posterUrl || "/placeholder.svg"}
                    alt={`${movie.title} poster`}
                    fill
                    className="object-cover rounded-lg shadow-2xl"
                    sizes="(max-width: 768px) 128px, 160px"
                    placeholder="blur"
                    blurDataURL="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0nNTAwJyBoZWlnaHQ9Jzc1MCcgeG1sbnM9J2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJz48cmVjdCB3aWR0aD0nNTAwJyBoZWlnaHQ9Jzc1MCcgZmlsbD0nI2I0YjRhNCcvPjwvc3ZnPg=="
                  />
                </div>

                <div className="flex-1">
                  <h1 className="text-2xl md:text-4xl font-bold text-white mb-2">{movie.title}</h1>

                  <div className="flex flex-wrap items-center gap-4 text-slate-300 mb-4">
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 text-yellow-400 fill-current" />
                      <span>{rating}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      <span>{releaseYear}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      <span>{runtime}</span>
                    </div>
                  </div>

                  {movieDetails?.genres && (
                    <div className="flex flex-wrap gap-2 mb-4">
                      {movieDetails.genres.map((genre) => (
                        <span
                          key={genre.id}
                          className="px-3 py-1 bg-purple-600/30 text-purple-200 rounded-full text-sm"
                        >
                          {genre.name}
                        </span>
                      ))}
                    </div>
                  )}

                  {movieDetails?.tagline && <p className="text-slate-300 italic mb-2">"{movieDetails.tagline}"</p>}
                </div>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="p-6">
            {loadingDetails ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400"></div>
              </div>
            ) : error ? (
              <div className="text-red-400 text-center py-8">{error}</div>
            ) : (
              <Tabs defaultValue="overview">
                <TabsList className="mb-6">
                  <TabsTrigger value="overview">Resumen</TabsTrigger>
                  <TabsTrigger value="details">Detalles</TabsTrigger>
                  <TabsTrigger value="recs">Recomendaciones</TabsTrigger>
                </TabsList>

                <TabsContent value="overview">
                  <div className="mb-8">
                    <h2 className="text-xl font-semibold text-white mb-3">Overview</h2>
                    <p className="text-slate-300 leading-relaxed">{movie.overview || "No overview available."}</p>
                  </div>
                </TabsContent>

                <TabsContent value="details">
                  {movieDetails && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                      <div>
                        <h3 className="text-lg font-semibold text-white mb-2">Details</h3>
                        <div className="space-y-2 text-slate-300">
                          <div>
                            <span className="text-slate-400">Status:</span> {movieDetails.status}
                          </div>
                          <div>
                            <span className="text-slate-400">Original Language:</span>{" "}
                            {movieDetails.original_language.toUpperCase()}
                          </div>
                          <div>
                            <span className="text-slate-400">Budget:</span>{" "}
                            {movieDetails.budget ? `$${movieDetails.budget.toLocaleString()}` : "N/A"}
                          </div>
                          <div>
                            <span className="text-slate-400">Revenue:</span>{" "}
                            {movieDetails.revenue ? `$${movieDetails.revenue.toLocaleString()}` : "N/A"}
                          </div>
                        </div>
                      </div>

                      {movieDetails.production_companies.length > 0 && (
                        <div>
                          <h3 className="text-lg font-semibold text-white mb-2">Production Companies</h3>
                          <div className="space-y-1 text-slate-300">
                            {movieDetails.production_companies.slice(0, 3).map((company) => (
                              <div key={company.id}>{company.name}</div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="recs">
                  <RecommendationList
                    recommendations={recommendations}
                    loading={loadingRecommendations}
                    movieTitle={movie.title}
                  />
                </TabsContent>
              </Tabs>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
