import { useState } from 'react'
import { Link } from 'react-router-dom'
import Start from '../Start'
import layoutA from '../../docs/screenshots/refinement/variants/layout-a.jpg'
import layoutB from '../../docs/screenshots/refinement/variants/layout-b.jpg'
import layoutC from '../../docs/screenshots/refinement/variants/layout-c.jpg'
import keyA from '../../docs/screenshots/refinement/variants/legend-a.jpg'
import keyB from '../../docs/screenshots/refinement/variants/legend-b.jpg'
import keyC from '../../docs/screenshots/refinement/variants/legend-c.jpg'
import './refinement.css'

const sets = {
  Layout: [
    ['Refined Balance', layoutA],
    ['Globe First', layoutB],
    ['Adaptive Atlas', layoutC],
  ],
  Legend: [
    ['Compact Legend', keyA],
    ['Expandable Legend', keyB],
    ['Editorial Scale', keyC],
  ],
  Landing: [
    ['The World Comes Alive', 'a'],
    ['A Lifetime of Journeys', 'b'],
    ['Quiet Memories', 'c'],
  ],
}
export default function RefinementLab() {
  const params = new URLSearchParams(location.search)
  const preview = params.get('landing')
  const [group, select] = useState<keyof typeof sets>('Layout')
  const [index, choose] = useState(0)
  const [title, src] = sets[group][index]
  if (preview === 'a' || preview === 'b' || preview === 'c') {
    const phase = params.get('phase')
    return (
      <Start
        landing={preview}
        demoPhase={phase && /^[0-6]$/.test(phase) ? Number(phase) : undefined}
      />
    )
  }
  return (
    <main className="refinement-lab">
      <Link to="/design-lab">← Design Lab</Link>
      <h1>Signature Atlas</h1>
      <nav>
        {(['Layout', 'Legend', 'Landing'] as const).map((g) => (
          <button key={g} aria-pressed={g === group} onClick={() => select(g)}>
            {g}
          </button>
        ))}
      </nav>
      <nav>
        {sets[group].map(([name], i) => (
          <button key={name} aria-pressed={i === index} onClick={() => choose(i)}>
            {'ABC'[i]} · {name}
          </button>
        ))}
      </nav>
      {group === 'Landing' ? (
        <>
          <Link to={'?landing=' + src} reloadDocument>
            Open full preview ↗
          </Link>
          <iframe key={src} title={title} src={'/design-lab/refinement?landing=' + src} />
        </>
      ) : (
        <a href={src}>
          <img alt={title} src={src} />
        </a>
      )}
    </main>
  )
}
