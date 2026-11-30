import type { Slice } from '../data/types'
import { TERMS } from '../data/dataset'
import { indicatorById, type Indicator } from '../lib/metrics'
import { isFail } from '../lib/format'
import { tipProps } from '../lib/tooltip'
import { Sparkline } from './charts/Sparkline'

const TILE_IDS = ['visits', 'schools', 'pupils', 'screened', 'cooksCert', 'menu', 'quality', 'mealUptake']

// What each headline indicator captures, and the form question it draws on.
const TILE_INFO: Record<string, { what: string; form: string }> = {
  visits: {
    what: 'How many monitoring forms were submitted in the current selection — one submitted form is one visit.',
    form: 'No single question — each submitted form counts as one visit.',
  },
  schools: {
    what: 'How many different schools were reached; a school visited more than once still counts once.',
    form: 'Q6.0 Name of School (with Q4.0 Name of District).',
  },
  pupils: {
    what: "Total pupil enrolment across the schools covered, using each school's most recent figure.",
    form: 'Q9.1 Boys + Q9.2 Girls → Q9.3 Total enrollment.',
  },
  screened: {
    what: 'Of all caterers seen, the share who have had the mandatory health screening.',
    form: 'Q15.3 “Has [caterer] undergone the mandatory health screening?”',
  },
  cooksCert: {
    what: 'Of all cooks across every caterer, the share holding a valid health certificate.',
    form: 'Q15.4.4 “How many cooks have a valid health certificate?” ÷ Q15.4.1 + Q15.4.2 (total cooks).',
  },
  menu: {
    what: 'Among only the schools that have a regional/district menu, the share actually following it.',
    form: 'Q11.0 “Do you have the Regional or district menu?” + Q11.1 “If YES, is it being followed?”',
  },
  quality: {
    what: "Average pass rate across the monitor's 8-item kitchen-observation checklist.",
    form: 'Q41.0–48.0 (apron, footwear, hygiene, tables, food warmer, bowls, quantity, quality).',
  },
  mealUptake: {
    what: 'Of all visits, the share where the interviewed pupil says they eat the school feeding meals.',
    form: 'Q38.0 “Do you eat the school feeding meals?”',
  },
}

interface Props {
  slice: Slice
  /** Geography-only slice (ignores term filter) — drives the term sparkline. */
  trendSlice: Slice
  onDrill: (indicator: Indicator) => void
}

function termSeries(ind: Indicator, trendSlice: Slice): (number | null)[] {
  return TERMS.map((t) => {
    const subs = trendSlice.subs.filter((s) => s.term === t)
    const cats = trendSlice.cats.filter((c) => c.term === t)
    return subs.length ? ind.aggregate({ subs, cats }).value : null
  })
}

/** 01 · Scorecard — a 4×2 ledger grid. No cards: columns are separated by gaps,
    cells by a single hairline. A failing KPI turns its kicker and number red. */
export function KpiGrid({ slice, trendSlice, onDrill }: Props) {
  return (
    <div className="kpi-grid">
      {TILE_IDS.map((id) => {
        const ind = indicatorById(id)
        const agg = ind.aggregate(slice)
        const series = termSeries(ind, trendSlice)
        const present = series.filter((v): v is number => v != null)
        const delta = present.length >= 2 ? present[present.length - 1] - present[0] : null
        const fail = ind.unit === 'percent' && isFail(agg.value)
        const unitSuffix = ind.unit === 'percent' ? 'pt' : ''
        const info = TILE_INFO[id]
        const tip = `<b>${ind.label}</b><br>${info.what}<br><span style="opacity:.72">Form: ${info.form}</span>`
        return (
          <button
            key={id}
            className={`kpi${fail ? ' fail' : ''}`}
            onClick={() => onDrill(ind)}
            aria-label={`${ind.label}: ${agg.display}. ${info.what} Opens a detailed breakdown.`}
            {...tipProps(tip)}
          >
            <span className="kpi-main">
              <span className="kpi-k">{ind.label}</span>
              <span className="kpi-val">
                {agg.display}
                {delta != null && delta !== 0 && (
                  <span className={`delta ${delta > 0 ? 'up' : 'down'}`}>
                    {' '}
                    {delta > 0 ? '▲' : '▼'}
                    {Math.abs(Math.round(delta))}
                    {unitSuffix}
                  </span>
                )}
              </span>
            </span>
            <span className="kpi-spark">
              <Sparkline points={series} colorVar={fail ? '--crit' : '--seq4'} />
            </span>
          </button>
        )
      })}
    </div>
  )
}
