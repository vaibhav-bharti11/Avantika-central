import type { InstagramStory } from '../data/types'
import { formatShortNumber } from '../data/analyticsService'

interface StoryDetailModalProps {
  story: InstagramStory | null
  onClose: () => void
}

export function StoryDetailModal({ story, onClose }: StoryDetailModalProps) {
  if (!story) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-2xl z-10 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--line)]">
          <div>
            <span className="text-[10px] uppercase tracking-[0.24em] font-semibold text-[var(--gold)]">
              Story Deep Dive · {story.storyType}
            </span>
            <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)] mt-0.5">
              {story.title}
            </h3>
            <span className="text-xs text-[var(--ink-soft)]">{story.publishedAt}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[var(--line)] bg-[var(--bg-soft)] p-2 text-sm text-[var(--ink)] hover:bg-[var(--line)] transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Story Visual Thumbnail + Primary KPIs */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-1 aspect-[9/16] overflow-hidden rounded-2xl border border-[var(--line)] shadow-inner">
            <img
              src={story.thumbnailUrl}
              alt={story.title}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="sm:col-span-2 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] p-3 text-center">
                <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                  {formatShortNumber(story.views)}
                </div>
                <div className="text-[9.5px] uppercase tracking-[0.16em] text-[var(--ink-faint)]">
                  Total Views
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] p-3 text-center">
                <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--sage)]">
                  {story.completionRate}%
                </div>
                <div className="text-[9.5px] uppercase tracking-[0.16em] text-[var(--ink-faint)]">
                  Completion
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] p-3 text-center">
                <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--gold)]">
                  {story.engagementRate}%
                </div>
                <div className="text-[9.5px] uppercase tracking-[0.16em] text-[var(--ink-faint)]">
                  Engagement
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] p-3 text-center">
                <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                  {story.linkClicks}
                </div>
                <div className="text-[9.5px] uppercase tracking-[0.16em] text-[var(--ink-faint)]">
                  Link Taps
                </div>
              </div>
            </div>

            {/* Navigation Flow Metrics */}
            <div className="rounded-xl border border-[var(--line)] p-3 bg-[var(--surface)] space-y-2">
              <div className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--ink-faint)] mb-1">
                Navigation & Tap Activity
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--ink-soft)]">Forward Taps</span>
                <span className="font-semibold text-[var(--ink)]">{story.forwardTaps}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--ink-soft)]">Back Taps (Rewatches)</span>
                <span className="font-semibold text-[var(--gold)]">{story.backTaps}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--ink-soft)]">Story Exits</span>
                <span className="font-semibold text-[var(--crimson)]">{story.exits}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--ink-soft)]">Followers Converted</span>
                <span className="font-semibold text-[var(--sage)]">+{story.followerConversion}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between pt-4 border-t border-[var(--line)] text-xs text-[var(--ink-faint)]">
          <span>Unique Viewers: {formatShortNumber(story.reach)}</span>
          <span className="text-[var(--gold)] font-medium">Verified Meta Graph API</span>
        </div>
      </div>
    </div>
  )
}
