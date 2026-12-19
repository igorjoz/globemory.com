import { useEffect, useState } from 'react'
import { ArrowLeft, Expand, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AtlasLoader } from '../components/AtlasLoader'
import { Dialog } from '../components/Dialog'
import desktop from '../../docs/screenshots/atlas/1440x900.jpg'
import phone from '../../docs/screenshots/atlas/390x844.jpg'
import './loading.css'

const variants = {
  minimal: 'Minimal Globe',
  living: 'Living Cartography',
  cinematic: 'Cinematic Earth',
}
type Variant = keyof typeof variants
const times = [
  [200, 'Instant · 200 ms'],
  [800, 'Fast · 800 ms'],
  [2000, 'Normal · 2 s'],
  [5000, 'Slow · 5 s'],
  [0, 'Continuous'],
] as const

export default function LoadingLab() {
  const [duration, setDuration] = useState(2000)
  const [device, setDevice] = useState('desktop')
  const [dark, setDark] = useState(false)
  const [selected, select] = useState<Variant>()
  const [run, replay] = useState(0)
  const [ready, finish] = useState(false)
  function restart() {
    finish(false)
    replay((n) => n + 1)
  }
  useEffect(() => {
    if (!duration) return
    const timer = setTimeout(() => finish(true), duration)
    return () => clearTimeout(timer)
  }, [duration, run])
  const controls = (
    <div className="preview-controls">
      <select
        aria-label="Duration"
        value={duration}
        onChange={(e) => {
          setDuration(Number(e.target.value))
          restart()
        }}
      >
        {times.map(([value, title]) => (
          <option key={value} value={value}>
            {title}
          </option>
        ))}
      </select>
      <select
        aria-label="Viewport"
        value={device}
        onChange={(e) => {
          setDevice(e.target.value)
          restart()
        }}
      >
        <option value="desktop">Desktop</option>
        <option value="phone">Phone</option>
      </select>
      <button
        aria-pressed={dark}
        onClick={() => {
          setDark(!dark)
          restart()
        }}
      >
        Night
      </button>
      <button onClick={restart}>
        <RotateCcw size={16} /> Replay
      </button>
    </div>
  )
  function preview(key: Variant) {
    return (
      <div className={'preview-frame ' + device + (ready ? ' complete' : '')}>
        <img src={device === 'phone' ? phone : desktop} alt="Atlas preview" />
        <div key={run} className="preview-layer">
          <AtlasLoader size="preview" variant={key} dark={dark} />
        </div>
      </div>
    )
  }
  return (
    <main className="loading-lab">
      <title>Loading experiences · Globemory</title>
      <Link to="/design-lab">
        <ArrowLeft size={17} /> Design Lab
      </Link>
      <h1>Loading experiences</h1>
      {controls}
      <section className="preview-grid">
        {(Object.keys(variants) as Variant[]).map((key) => (
          <article key={key}>
            {preview(key)}
            <button
              aria-label={'Expand ' + variants[key]}
              onClick={() => {
                select(key)
                restart()
              }}
            >
              <span>
                {variants[key]}
                {key === 'living' && <small>Live</small>}
              </span>
              <Expand size={18} />
            </button>
          </article>
        ))}
      </section>
      {selected && (
        <Dialog
          className="loading-focus"
          close={() => select(undefined)}
          title={variants[selected]}
        >
          {preview(selected)}
          {controls}
        </Dialog>
      )}
    </main>
  )
}
