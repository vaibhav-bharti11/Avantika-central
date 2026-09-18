import { HealthRing } from './HealthRing'

interface BubbleProps {
  id: string
  name: string
  kpi: string
  sub: string
  score: number
  alerts: number
  isGroup?: boolean
  position: [number, number]
  onOpen: () => void
}

export function Bubble({ id, name, kpi, sub, score, alerts, isGroup = false, position, onOpen }: BubbleProps) {
  const size = isGroup ? 230 : 172
  return (
    <button
      className={`bubble ${isGroup ? '' : 'orb'}`}
      id={id}
      style={{ left: `${position[0]}%`, top: `${position[1]}%` }}
      aria-label={`${isGroup ? 'Group god-view' : name} — open details`}
      onClick={onOpen}
    >
      <HealthRing size={size} score={score} />
      {alerts > 0 && <span className="alert-dot">{alerts}</span>}
      <span className="b-name">{name}</span>
      <span className="b-kpi">{kpi}</span>
      <span className="b-sub">{sub}</span>
      <span className="b-score">health {score}</span>
    </button>
  )
}
