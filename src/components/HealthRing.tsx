interface HealthRingProps {
  size: number
  score: number
}

/** SVG health ring — geometry identical to the prototype's ringSVG(). */
export function HealthRing({ size, score }: HealthRingProps) {
  const r = size / 2 + 5
  const C = 2 * Math.PI * r
  const off = C * (1 - score / 100)
  const cls = score >= 82 ? 'good' : score < 72 ? 'warn' : ''
  const box = size + 18
  return (
    <svg className="ring" viewBox={`0 0 ${box} ${box}`}>
      <circle className="track" cx={box / 2} cy={box / 2} r={r} />
      <circle
        className={`arc ${cls}`}
        cx={box / 2}
        cy={box / 2}
        r={r}
        strokeDasharray={C}
        strokeDashoffset={off}
      />
    </svg>
  )
}
