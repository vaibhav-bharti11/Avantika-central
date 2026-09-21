import { HealthRing } from './HealthRing'

interface BubbleProps {
  id: string
  name: string
  kpi: string
  sub: string
  score: number
  alerts: number
  isGroup?: boolean
  tag?: string
  position: [number, number]
  onOpen: () => void
}

export function Bubble({
  id,
  name,
  kpi,
  sub,
  score,
  alerts,
  isGroup = false,
  tag,
  position,
  onOpen,
}: BubbleProps) {
  const size = isGroup ? 196 : 142

  return (
    <button
      type="button"
      className={`bubble ${isGroup ? 'group-sphere' : 'orb-sphere'}`}
      id={id}
      style={{ left: `${position[0]}%`, top: `${position[1]}%` }}
      aria-label={`${isGroup ? 'Group god-view' : name} — open details`}
      onClick={onOpen}
    >
      <HealthRing size={size} score={score} isGroup={isGroup} />
      {alerts > 0 && (
        <span className="alert-dot" title={`${alerts} open alert items`}>
          {alerts}
        </span>
      )}

      {/* Decorative Brand Eyebrow Tag */}
      {tag && (
        <span className="b-tag">
          {tag}
        </span>
      )}

      {isGroup && (
        <span className="b-badge-group">
          ◈ GOD VIEW ◈
        </span>
      )}

      {!isGroup && <span className="b-name">{name}</span>}

      <span className="b-kpi">{kpi}</span>
      <span className="b-sub">{sub}</span>

      <div className="b-footer-score">
        <span className="b-score-pill">
          health {score}
        </span>
      </div>
    </button>
  )
}
