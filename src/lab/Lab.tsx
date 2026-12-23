import { useState } from 'react'
import { ArrowUpRight, Columns2, Heart, Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { themes } from '../domain/model'
import { directions } from './directions'
import { Dialog } from '../components/Dialog'
import './lab.css'

function Contours() {
  return (
    <svg className="contours" viewBox="0 0 540 430" fill="none" aria-hidden>
      {Array.from({ length: 34 }, (_, i) => (
        <path
          key={i}
          transform={`translate(${-i * 9} ${-i * 7})`}
          d="M-10 410 C 130 423 91 297 181 302 S 253 215 322 210 S 358 134 423 115 S 516 103 530 -20"
        />
      ))}
    </svg>
  )
}
function Flight() {
  return (
    <svg className="flight" viewBox="0 0 280 130" fill="none" aria-hidden>
      <path
        d="M3 9C-8 71 80 114 130 74C177 35 91 34 107 83C121 128 218 88 246 40"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="5 6"
      />
      <path
        d="m248 25-18-15 4-3 23 10 12-10c6-4 9 0 4 5l-12 11 6 25-4 3-11-21-10 7v7l-3 2-3-9-8-5 3-2 7 2Z"
        fill="currentColor"
      />
    </svg>
  )
}
export default function Lab() {
  const [compare, setCompare] = useState(false)
  const [favorite, choose] = useState(() => {
    try {
      return localStorage.getItem('preferred-theme')
    } catch {
      return null
    }
  })
  const [storageError, setStorageError] = useState(false)
  return (
    <main className="lab">
      <title>Globemory — Travel Journal Design Lab</title>
      <Contours />
      <div className="lab-wrap">
        <header className="flex items-center justify-between">
          <Link to="/" className="brand flex items-center">
            <img width="39" src="/mark.svg" alt="" />
            Globemory<span className="mono">Design Lab</span>
          </Link>
          <button className="compare" onClick={() => setCompare(true)}>
            <Columns2 size={17} /> Compare<span> designs</span>
          </button>
        </header>
        <section className="intro">
          <Flight />
          <h1>
            Every journey leaves <em>a trace.</em>
          </h1>
          <p>Five ways to explore your travel memories. Choose your favorite design.</p>
        </section>
        <div className="choices">
          {(['signature-atlas', ...themes.filter((t) => t !== 'signature-atlas')] as const).map(
            (theme, index) => {
              const { name, description, palette } = directions[theme]
              const selected = theme === favorite
              return (
                <motion.article
                  key={theme}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.06 }}
                  className={'choice ' + theme}
                >
                  <div className="art">
                    <img src={directions[theme].cover} alt="" />
                  </div>
                  <button
                    aria-pressed={selected}
                    className="round heart"
                    aria-label={'Favorite ' + name}
                    onClick={() => {
                      const next = selected ? '' : theme
                      choose(next)
                      try {
                        localStorage.setItem('preferred-theme', next)
                      } catch {
                        setStorageError(true)
                      }
                    }}
                  >
                    <Heart size={19} fill={selected ? 'currentColor' : 'none'} />
                  </button>
                  <div className="choice-body">
                    <div className="palette">
                      {palette.map((color) => (
                        <i key={color} style={{ background: color }} title={color} />
                      ))}
                    </div>
                    {theme === 'signature-atlas' && <small className="mono">Featured design</small>}
                    <h2>{name}</h2>
                    <p>{description}</p>
                    <Link to={'/' + theme} aria-label={'Open ' + name}>
                      Open prototype <ArrowUpRight size={18} />
                    </Link>
                  </div>
                </motion.article>
              )
            },
          )}
        </div>
        <Link className="loading-link" to="/design-lab/loading">
          Loading experiences <ArrowUpRight size={20} />
        </Link>
        <Link className="loading-link" to="/design-lab/refinement">
          Signature Atlas · Refinement <ArrowUpRight size={20} />
        </Link>
        <footer>
          <Info size={15} />
          {storageError
            ? 'Storage unavailable. Your preference lasts until you leave this page.'
            : 'All prototypes share the same fictional travel journal.'}
        </footer>
      </div>
      {compare && (
        <Dialog title="Compare designs" close={() => setCompare(false)} className="comparison">
          <h2>Compare designs</h2>
          <p>
            Each prototype includes replay, time filters, a photo album and an interactive globe.
          </p>
          {themes.map((key) => {
            const d = directions[key]
            return (
              <Link key={key} to={'/' + key}>
                <img src={d.cover} alt="" />
                <div>
                  <h3>{d.name}</h3>
                  {d.focus} · {d.layout}
                  <small>{d.font}</small>
                </div>
                <ArrowUpRight />
              </Link>
            )
          })}
        </Dialog>
      )}
    </main>
  )
}
