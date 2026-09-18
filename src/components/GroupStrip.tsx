import { fmtL } from '../data/seed'
import type { GroupSummary } from '../data/seed'

export function GroupStrip({ group }: { group: GroupSummary }) {
  return (
    <div className="group-strip">
      <div className="gs-item">
        <div className="v">{fmtL(group.revToday)}</div>
        <div className="l">Group revenue · today</div>
        <div className="d up">▲ 7.2% vs last week</div>
      </div>
      <div className="gs-item">
        <div className="v">{fmtL(group.revMTD)}</div>
        <div className="l">Revenue · MTD</div>
        <div className="d up">90% of ₹54L target</div>
      </div>
      <div className="gs-item">
        <div className="v">81<small>/100</small></div>
        <div className="l">Group health</div>
        <div className="d up">▲ 3 pts WoW</div>
      </div>
      <div className="gs-item">
        <div className="v">{group.alerts}</div>
        <div className="l">Needs attention</div>
        <div className="d down">2 revenue leaks live</div>
      </div>
      <div className="gs-item">
        <div className="v">94.2<small>%</small></div>
        <div className="l">Attendance · all outlets</div>
        <div className="d up">Geo-verified</div>
      </div>
    </div>
  )
}
