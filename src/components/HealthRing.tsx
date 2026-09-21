interface HealthRingProps {
  size: number
  score: number
  isGroup?: boolean
}

export function HealthRing({ size, score, isGroup = false }: HealthRingProps) {
  const r = size / 2 + 5
  const C = 2 * Math.PI * r
  const off = C * (1 - score / 100)
  const cls = score >= 82 ? 'good' : score < 72 ? 'warn' : ''
  const box = size + 20

  return (
    <svg className="ring" viewBox={`0 0 ${box} ${box}`}>
      <defs>
        <filter id={`glow-${size}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Background Outer Ring */}
      <circle className="track" cx={box / 2} cy={box / 2} r={r} strokeWidth={isGroup ? 3.5 : 3} />

      {/* Active Health Arc */}
      <circle
        className={`arc ${cls}`}
        cx={box / 2}
        cy={box / 2}
        r={r}
        strokeWidth={isGroup ? 3.5 : 3}
        strokeDasharray={C}
        strokeDashoffset={off}
      />
    </svg>
  )
}
