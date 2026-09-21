import type { AudienceDemographics } from '../../data/types'

interface AudienceChartProps {
  data: AudienceDemographics
}

export function AudienceChart({ data }: AudienceChartProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Age Distribution */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <h4 className="text-[10px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
          Age Demographics
        </h4>
        <div className="space-y-3">
          {data.ageDistribution.map((item) => (
            <div key={item.range} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[var(--ink-soft)]">{item.range}</span>
                <span className="font-semibold text-[var(--ink)]">{item.percentage}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
                <div
                  className="h-full rounded-full bg-[var(--gold)] transition-all duration-500"
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Gender Split */}
        <div className="mt-6 pt-5 border-t border-[var(--line)]">
          <div className="flex items-center justify-between mb-2 text-xs">
            <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--ink-faint)]">
              Gender Split
            </span>
            <span className="text-[11px] text-[var(--ink-soft)]">
              {data.genderDistribution[0].gender} {data.genderDistribution[0].percentage}% ·{' '}
              {data.genderDistribution[1].gender} {data.genderDistribution[1].percentage}%
            </span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
            <div
              className="bg-[var(--gold)]"
              style={{ width: `${data.genderDistribution[0].percentage}%` }}
              title={`${data.genderDistribution[0].gender}: ${data.genderDistribution[0].percentage}%`}
            />
            <div
              className="bg-[var(--sage)]"
              style={{ width: `${data.genderDistribution[1].percentage}%` }}
              title={`${data.genderDistribution[1].gender}: ${data.genderDistribution[1].percentage}%`}
            />
          </div>
        </div>
      </div>

      {/* Top Cities */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <h4 className="text-[10px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
          Top Audience Locations
        </h4>
        <div className="space-y-3">
          {data.topCities.map((item) => (
            <div key={item.city} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[var(--ink-soft)]">{item.city}</span>
                <span className="font-semibold text-[var(--ink)]">{item.percentage}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
                <div
                  className="h-full rounded-full bg-[var(--sage)] transition-all duration-500"
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Top Countries */}
        <div className="mt-6 pt-5 border-t border-[var(--line)]">
          <div className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--ink-faint)] mb-2">
            Top Countries
          </div>
          <div className="flex flex-wrap gap-2">
            {data.topCountries.map((c) => (
              <span
                key={c.country}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg-soft)] px-2.5 py-1 text-[11px] font-medium"
              >
                <span>{c.country}</span>
                <span className="text-[var(--gold)] font-semibold">{c.percentage}%</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Active Days & Hours Heatmap/Activity */}
      <div className="md:col-span-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-[10px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)]">
            Follower Peak Activity Rhythm
          </h4>
          <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--gold)]">
            Best time to publish: Fri–Sun 8–10 PM
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-7 gap-2 pt-2">
          {data.activeDays.map((d) => (
            <div
              key={d.day}
              className="flex flex-col items-center justify-center p-3 rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] text-center transition-transform hover:scale-[1.03]"
            >
              <span className="text-[11px] uppercase tracking-widest font-semibold text-[var(--ink-soft)]">
                {d.day}
              </span>
              <span className="font-['Cormorant_Garamond'] text-xl font-bold my-1 text-[var(--ink)]">
                {d.activityScore}
              </span>
              <span
                className={`text-[9.5px] uppercase tracking-wider font-semibold ${
                  d.activityScore >= 90
                    ? 'text-[var(--sage)]'
                    : d.activityScore >= 60
                    ? 'text-[var(--gold)]'
                    : 'text-[var(--ink-faint)]'
                }`}
              >
                {d.activityScore >= 90 ? 'Peak' : d.activityScore >= 60 ? 'Moderate' : 'Quiet'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
