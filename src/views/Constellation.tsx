import { Bubble } from '../components/Bubble'
import { fmtL } from '../data/seed'
import type { BizData, BizKey } from '../data/seed'

export type SphereKey = 'group' | BizKey

const POSITIONS: Record<SphereKey, [number, number]> = {
  group: [50, 50],
  basque: [50, 12.5],
  kampai: [15.5, 50],
  embassyR: [84.5, 50],
  embassyC: [50, 87.5],
}

const ORBS: BizKey[] = ['basque', 'kampai', 'embassyR', 'embassyC']

interface ConstellationProps {
  biz: BizData
  onOpen: (key: SphereKey) => void
}

export function Constellation({ biz, onOpen }: ConstellationProps) {
  return (
    <>
      <div className="stage-wrap">
        <div className="stage">
          <svg className="links" viewBox="0 0 100 100" preserveAspectRatio="none">
            {ORBS.map((k) => (
              <line key={k} x1={50} y1={50} x2={POSITIONS[k][0]} y2={POSITIONS[k][1]} />
            ))}
          </svg>
          <Bubble
            id="b-group"
            name="God View"
            kpi={fmtL(biz.group.revToday)}
            sub="group · today"
            score={biz.group.health}
            alerts={biz.group.alerts}
            isGroup
            position={POSITIONS.group}
            onOpen={() => onOpen('group')}
          />
          {ORBS.map((k) => (
            <Bubble
              key={k}
              id={`b-${k}`}
              name={biz[k].name}
              kpi={fmtL(biz[k].revToday)}
              sub="today"
              score={biz[k].health}
              alerts={biz[k].alerts}
              position={POSITIONS[k]}
              onOpen={() => onOpen(k)}
            />
          ))}
        </div>
      </div>
      <div className="stage-hint">Tap any sphere to drill down · Centre sphere = group god-view</div>
    </>
  )
}
