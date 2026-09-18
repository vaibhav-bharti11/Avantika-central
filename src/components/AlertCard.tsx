import type { BizAlert } from '../data/seed'

const TAG_LABEL = { leak: 'Leak', watch: 'Watch', win: 'Win' } as const
const TAG_CLASS = { leak: '', watch: 'amber', win: 'green' } as const

export function AlertCard({ alert }: { alert: BizAlert }) {
  return (
    <div className={`alert ${TAG_CLASS[alert.tag]}`}>
      <span className={`tag ${alert.tag}`}>{TAG_LABEL[alert.tag]}</span>
      <div>
        <div className="at">
          {alert.biz && <span style={{ color: 'var(--gold)' }}>{alert.biz} — </span>}
          {alert.t}
        </div>
        <div className="ad">{alert.d}</div>
      </div>
    </div>
  )
}
