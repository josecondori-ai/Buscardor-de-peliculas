"use client"

import type { Movie } from "@/types/movie"
import { Star, Calendar } from "lucide-react"
import Image from "next/image"

interface MovieCardProps {
  movie: Movie
  onClick: () => void
}

export default function MovieCard({ movie, onClick }: MovieCardProps) {
  const posterUrl = movie.poster_path
    ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
    : "/placeholder.svg?height=750&width=500"

  const releaseYear = movie.release_date ? new Date(movie.release_date).getFullYear() : "N/A"
  const rating = movie.vote_average ? movie.vote_average.toFixed(1) : "N/A"

  return (
    <div
      onClick={onClick}
      className="group cursor-pointer bg-white/5 backdrop-blur-sm rounded-xl overflow-hidden border border-white/10 hover:border-purple-500/50 transition-all duration-300 hover:scale-105 hover:shadow-2xl hover:shadow-purple-500/20"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick()
        }
      }}
      aria-label={`View details for ${movie.title}`}
    >
      <div className="aspect-[2/3] relative overflow-hidden">
        <Image
          src={posterUrl || "/placeholder.svg"}
          alt={`${movie.title} poster`}
          fill
          className="object-cover group-hover:scale-110 transition-transform duration-300"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1536px) 33vw, 20vw"
          placeholder="blur"
          blurDataURL="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0nNTAwJyBoZWlnaHQ9Jzc1MCcgeG1sbnM9J2h0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnJz48cmVjdCB3aWR0aD0nNTAwJyBoZWlnaHQ9Jzc1MCcgZmlsbD0nI2I0YjRhNCcvPjwvc3ZnPg=="
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Rating Badge */}
        {movie.vote_average > 0 && (
          <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-sm rounded-full px-2 py-1 flex items-center gap-1">
            <Star className="h-3 w-3 text-yellow-400 fill-current" />
            <span className="text-white text-xs font-medium">{rating}</span>
          </div>
        )}
      </div>

      <div className="p-4">
        <h3 className="text-white font-semibold text-sm md:text-base line-clamp-2 mb-2 group-hover:text-purple-300 transition-colors">
          {movie.title}
        </h3>

        <div className="flex items-center gap-2 text-slate-400 text-xs">
          <Calendar className="h-3 w-3" />
          <span>{releaseYear}</span>
        </div>

        {movie.overview && <p className="text-slate-400 text-xs mt-2 line-clamp-3">{movie.overview}</p>}
      </div>
    </div>
  )
}
