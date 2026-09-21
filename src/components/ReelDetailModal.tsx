import type { InstagramReel } from '../data/types'
import { formatShortNumber } from '../data/analyticsService'

interface ReelDetailModalProps {
  reel: InstagramReel | null
  onClose: () => void
}

export function ReelDetailModal({ reel, onClose }: ReelDetailModalProps) {
  if (!reel) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-2xl z-10 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--line)]">
          <div>
            <span className="text-[10px] uppercase tracking-[0.24em] font-semibold text-[var(--gold)]">
              Reel Performance Inspector
            </span>
            <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)] mt-0.5">
              {reel.title}
            </h3>
            <span className="text-xs text-[var(--ink-soft)]">{reel.publishedAt}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[var(--line)] bg-[var(--bg-soft)] p-2 text-sm text-[var(--ink)] hover:bg-[var(--line)] transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-1 aspect-[9/16] overflow-hidden rounded-2xl border border-[var(--line)] shadow-inner">
            <img
              src={reel.thumbnailUrl}
              alt={reel.title}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="sm:col-span-2 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] p-3 text-center">
                <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                  {formatShortNumber(reel.views)}
                </div>
                <div className="text-[9.5px] uppercase tracking-[0.16em] text-[var(--ink-faint)]">
                  Total Views
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] p-3 text-center">
                <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--sage)]">
                  {formatShortNumber(reel.reach)}
                </div>
                <div className="text-[9.5px] uppercase tracking-[0.16em] text-[var(--ink-faint)]">
                  Total Reach
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] p-3 text-center">
                <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--gold)]">
                  {reel.avgWatchTimeSeconds}s
                </div>
                <div className="text-[9.5px] uppercase tracking-[0.16em] text-[var(--ink-faint)]">
                  Avg Watch Time
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] p-3 text-center">
                <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--sage)]">
                  +{reel.followersGained}
                </div>
                <div className="text-[9.5px] uppercase tracking-[0.16em] text-[var(--ink-faint)]">
                  Followers Gained
                </div>
              </div>
            </div>

            {/* Engagement Breakdown */}
            <div className="rounded-xl border border-[var(--line)] p-3 bg-[var(--surface)] space-y-2">
              <div className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--ink-faint)] mb-1">
                Engagement & Saves
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--ink-soft)]">Likes</span>
                <span className="font-semibold text-[var(--ink)]">{formatShortNumber(reel.likes)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--ink-soft)]">Comments</span>
                <span className="font-semibold text-[var(--ink)]">{reel.comments}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--ink-soft)]">Direct Shares</span>
                <span className="font-semibold text-[var(--gold)]">{formatShortNumber(reel.shares)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--ink-soft)]">Bookmarks / Saves</span>
                <span className="font-semibold text-[var(--sage)]">{formatShortNumber(reel.saves)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--ink-soft)]">Video Completion Rate</span>
                <span className="font-semibold text-[var(--ink)]">{reel.completionRate}%</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between pt-4 border-t border-[var(--line)] text-xs text-[var(--ink-faint)]">
          <span>Watch Time: {Math.round(reel.watchTimeSeconds / 60).toLocaleString()} mins total</span>
          <span className="text-[var(--gold)] font-medium">Viral Discovery Alg</span>
        </div>
      </div>
    </div>
  )
}
