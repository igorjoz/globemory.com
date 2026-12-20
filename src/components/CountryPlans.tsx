import { tr, countryName, quantity, type Message } from '../i18n'
import { useState } from 'react'
import { ChevronRight, Plus, Search, Trash2 } from 'lucide-react'
import type { Country } from '../domain/model'
import { planNoteLimit, type CountryPlan } from '../domain/journal'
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
  const [error, setError] = useState<Message | ''>('')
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
        setError('plans.conflict')
      } else setError('plans.couldNotConfirmYourChangesTry')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={countryName(country)}
      close={() => {
        if (!busy) close()
      }}
      className="journey-dialog"
    >
      <span className="mono">
        {plan?.completedAt ? tr('plans.completed') : tr('plans.wantToVisit')}
      </span>
      <h2>{countryName(country)}</h2>
      <fieldset disabled={busy}>
        <label>
          {tr('plans.tripIdeas')}{' '}
          <textarea
            maxLength={planNoteLimit}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={tr('plans.whatWouldYouLikeToSee')}
          />
        </label>
        {error && <p role="alert">{tr(error)}</p>}
        <div className="journey-actions">
          {conflict ? (
            <button
              className="start-primary"
              onClick={() =>
                void refresh()
                  .then(close)
                  .catch(() => setError('plans.couldNotReloadTryAgain'))
              }
            >
              {tr('plans.reloadPlans')}
            </button>
          ) : (
            <button className="start-primary" onClick={() => void save()}>
              {busy
                ? tr('plans.saving')
                : plan?.completedAt
                  ? tr('plans.reopenPlan')
                  : plan
                    ? tr('plans.saveChanges')
                    : tr('plans.savePlan')}
            </button>
          )}
          {plan && !conflict && (
            <button className="country-remove" onClick={() => setConfirm(true)}>
              <Trash2 size={16} /> {tr('plans.deletePlan')}
            </button>
          )}
        </div>
      </fieldset>
      {confirm && (
        <Dialog
          title={tr('plans.deletePlan')}
          close={() => setConfirm(false)}
          className="journey-dialog"
        >
          <h2>{tr('common.confirmPlan', { name: countryName(country) })}</h2>
          <p>{tr('plans.deleteWarning')}</p>
          <div className="journey-actions">
            <button className="start-primary" onClick={() => void save(true)}>
              {tr('plans.deletePlan')}
            </button>
            <button onClick={() => setConfirm(false)}>{tr('plans.cancel')}</button>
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
        <h1>{tr('plans.wantToVisit')}</h1>
      </div>
      <p className="plan-count">
        {quantity('countries', count)} {tr('plans.plannedDotSelectOnTheGlobe')}
      </p>
      <div className="country-search">
        <Search size={18} />
        <input
          aria-label={tr('plans.findADestination')}
          type="search"
          placeholder={tr('plans.findACountryOrTerritory')}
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
            {t === 'all'
              ? tr('plans.allCountries')
              : t === 'planned'
                ? tr('plans.planned')
                : tr('plans.completed')}
          </button>
        ))}
      </div>
      <ul className="country-list plan-list">
        {!entries.length && (
          <li className="no-countries">
            {query
              ? tr('plans.noMatches')
              : tab === 'planned'
                ? tr('plans.chooseACountryToStartYour')
                : tr('plans.completedPlansWillAppearHereAfter')}
          </li>
        )}
        {entries.map((c) => {
          const plan = byCode.get(c.code)
          return (
            <li key={c.code}>
              <button onClick={() => select(c)}>
                <span>
                  {countryName(c)}
                  {plan?.note && <small>{plan.note}</small>}
                </span>
                {plan ? (
                  <>
                    <small>{plan.completedAt ? tr('plans.completed') : tr('plans.planned')}</small>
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
          <Plus size={18} /> {tr('plans.addCountry')}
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
