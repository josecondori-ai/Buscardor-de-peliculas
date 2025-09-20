"use client"

import type { Recommendation } from "@/types/movie"
import { Sparkles, Film } from "lucide-react"

interface RecommendationListProps {
  recommendations: Recommendation[]
  loading: boolean
  movieTitle: string
}

export default function RecommendationList({ recommendations, loading, movieTitle }: RecommendationListProps) {
  if (loading) {
    return (
      <div className="border-t border-slate-700 pt-8">
        <div className="flex items-center gap-2 mb-6">
          <Sparkles className="h-5 w-5 text-purple-400" />
          <h2 className="text-xl font-semibold text-white">AI Recommendations</h2>
        </div>

        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400"></div>
        </div>
      </div>
    )
  }

  if (!recommendations.length) {
    return (
      <div className="border-t border-slate-700 pt-8">
        <div className="flex items-center gap-2 mb-6">
          <Sparkles className="h-5 w-5 text-purple-400" />
          <h2 className="text-xl font-semibold text-white">AI Recommendations</h2>
        </div>

        <div className="text-center py-8">
          <Film className="h-12 w-12 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400">Unable to generate recommendations at this time.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="border-t border-slate-700 pt-8">
      <div className="flex items-center gap-2 mb-6">
        <Sparkles className="h-5 w-5 text-purple-400" />
        <h2 className="text-xl font-semibold text-white">If you liked "{movieTitle}", you might also enjoy...</h2>
      </div>

      <div className="grid gap-4">
        {recommendations.map((rec, index) => (
          <div
            key={index}
            className="bg-slate-800/50 rounded-lg p-4 border border-slate-700/50 hover:border-purple-500/30 transition-colors"
          >
            <h3 className="text-white font-semibold mb-2 flex items-center gap-2">
              <Film className="h-4 w-4 text-purple-400" />
              {rec.title}
            </h3>
            <p className="text-slate-300 text-sm leading-relaxed">{rec.reason}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 text-xs text-slate-500 text-center">Recommendations powered by AI</div>
    </div>
  )
}
