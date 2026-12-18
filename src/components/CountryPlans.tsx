import { useState } from 'react'
import { ChevronRight, Plus, Search, Trash2 } from 'lucide-react'
import type { Country } from '../domain/model'
import type { CountryPlan } from '../domain/journal'
import { findCountries } from '../domain/countries'
import { ApiError, userJournal } from '../data/userJournal'
import { Dialog } from './Dialog'

interface Props {
  plans: CountryPlan[]
  catalog: Country[]
  selected?: Country
  select: (country?: Country) => void
  refresh: () => Promise<void>
}

function EditPlan({
  country,
  plan,
  close,
  refresh,
}: {
  country: Country
  plan?: CountryPlan
  close: () => void
  refresh: Props['refresh']
}) {
  // Pin the original version while an editor is open, including during a background refresh.
  const [original] = useState(plan)
  const [note, setNote] = useState(original?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const [confirm, setConfirm] = useState(false)
  async function save(remove = false) {
    setBusy(true)
    setConfirm(false)
    setError('')
    try {
      if (remove && original) await userJournal.removePlan(original)
      else await userJournal.savePlan(country.code, note, original?.version)
      await refresh()
      close()
    } catch (err) {
      if (err instanceof ApiError && err.status === 412) {
        setConflict(true)
        setError('This plan changed. Reload to see the latest version.')
      } else setError('Could not confirm your changes. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={country.name}
      close={() => {
        if (!busy) close()
      }}
      className="journey-dialog"
    >
      <span className="mono">{plan?.completedAt ? 'Completed' : 'Want to visit'}</span>
      <h2>{country.name}</h2>
      <fieldset disabled={busy}>
        <label>
          Trip ideas
          <textarea
            maxLength={5000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What would you like to see?"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="journey-actions">
          {conflict ? (
            <button
              className="start-primary"
              onClick={() =>
                void refresh()
                  .then(close)
                  .catch(() => setError('Could not reload. Try again.'))
              }
            >
              Reload plans
            </button>
          ) : (
            <button className="start-primary" onClick={() => void save()}>
              {busy
                ? 'Saving…'
                : plan?.completedAt
                  ? 'Reopen plan'
                  : plan
                    ? 'Save changes'
                    : 'Save plan'}
            </button>
          )}
          {plan && !conflict && (
            <button className="country-remove" onClick={() => setConfirm(true)}>
              <Trash2 size={16} /> Delete plan
            </button>
          )}
        </div>
      </fieldset>
      {confirm && (
        <Dialog title="Delete plan" close={() => setConfirm(false)} className="journey-dialog">
          <h2>Delete your plan for {country.name}?</h2>
          <p>Your note will also be deleted. Your journeys and visits will stay.</p>
          <div className="journey-actions">
            <button className="start-primary" onClick={() => void save(true)}>
              Delete plan
            </button>
            <button onClick={() => setConfirm(false)}>Cancel</button>
          </div>
        </Dialog>
      )}
    </Dialog>
  )
}

export function CountryPlans({ plans, catalog, selected, select, refresh }: Props) {
  const [tab, setTab] = useState<'planned' | 'completed' | 'all'>('planned')
  const [query, search] = useState('')
  const byCode = new Map(plans.map((p) => [p.code, p]))
  const entries = findCountries(catalog, query).filter((c) => {
    const plan = byCode.get(c.code)
    return tab === 'all' || (plan && !!plan.completedAt === (tab === 'completed'))
  })
  const count = plans.filter((p) => !p.completedAt).length
  return (
    <>
      <div className="country-title">
        <h1>Want to visit</h1>
      </div>
      <p className="plan-count">
        {count} {count === 1 ? 'country' : 'countries'} planned · Select on the globe or in the
        list.
      </p>
      <div className="country-search">
        <Search size={18} />
        <input
          aria-label="Find a destination"
          type="search"
          placeholder="Find a country or territory"
          value={query}
          onChange={(e) => {
            search(e.target.value)
            if (e.target.value) setTab('all')
          }}
        />
      </div>
      <div className="country-tabs">
        {(['planned', 'completed', 'all'] as const).map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              search('')
              setTab(t)
            }}
          >
            {t === 'all' ? 'All countries' : t === 'planned' ? 'Planned' : 'Completed'}
          </button>
        ))}
      </div>
      <ul className="country-list plan-list">
        {!entries.length && (
          <li className="no-countries">
            {query
              ? 'No matches.'
              : tab === 'planned'
                ? 'Choose a country to start your wish list.'
                : 'Completed plans will appear here after a visit.'}
          </li>
        )}
        {entries.map((c) => {
          const plan = byCode.get(c.code)
          return (
            <li key={c.code}>
              <button onClick={() => select(c)}>
                <span>
                  {c.name}
                  {plan?.note && <small>{plan.note}</small>}
                </span>
                {plan ? (
                  <>
                    <small>{plan.completedAt ? 'Completed' : 'Planned'}</small>
                    <ChevronRight size={16} />
                  </>
                ) : (
                  <Plus size={18} />
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {tab !== 'all' && (
        <button
          className="start-primary"
          onClick={() => {
            search('')
            setTab('all')
          }}
        >
          <Plus size={18} /> Add country
        </button>
      )}
      {selected && (
        <EditPlan
          key={selected.code}
          country={selected}
          plan={byCode.get(selected.code)}
          close={() => {
            select()
            setTab('planned')
            search('')
          }}
          refresh={refresh}
        />
      )}
    </>
  )
}
