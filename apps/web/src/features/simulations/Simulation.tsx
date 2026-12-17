import { useState } from 'react'
import { ArrowRight, Bookmark, History as HistoryIcon, X, Zap, ChevronRight } from 'lucide-react'
import type { Report, Summary } from '../../../../../packages/contracts/analysis.ts'
import type { Resource } from '../topology/layout.ts'

type Props = {
  report: Report
  resources: Resource[]
  selected?: Resource
  select: (item: Resource) => void
  close: () => void
  save?: () => void
  date?: string
  busy: boolean
}

export function Simulation({ report, resources, selected, select, close, save, date, busy }: Props) {
  const [filter, setFilter] = useState('All')
  const { impacts, source, cycles, isolated } = report
  const index = new Map(resources.map(r => [r.name, r]))
  const direct = impacts.filter(i => i.distance === 1).length
  const owners = new Set(impacts.map(i => index.get(i.name)!.owner))
  const critical = impacts.filter(i => index.get(i.name)?.criticality === 'Critical').length
  const active = impacts.find(i => i.name === selected?.name)
  const down = impacts.filter(i => i.status === 'Unavailable').length
  return <aside className="impact">
    <header><Zap />Failure simulation<button disabled={busy} onClick={close} aria-label="Close simulation"><X /></button></header>
    <section>
      <small>{date ? 'Saved · ' + new Date(date).toLocaleString() : 'Preview · No infrastructure changes'}</small>
      <h2>{source}</h2>
      <div className="distribution" aria-hidden="true">
        <i style={{ flex: down }} /><i style={{ flex: impacts.length - down }} /><i style={{ flex: resources.length - impacts.length - 1 }} />
      </div>
      <div className="breakdown">
        <small>{down} unavailable</small><small>{impacts.length - down} degraded</small>
        <small>{resources.length - impacts.length - 1} unaffected</small>
      </div>
      <div className="metrics">
        <span>{direct}<small>Direct</small></span>
        <span>{impacts.length - direct}<small>Indirect</small></span>
        <span>{critical}<small>Critical</small></span>
        <span>{owners.size}<small>Teams</small></span>
      </div>
      {save && <button className="primary" disabled={busy} onClick={save}><Bookmark />Save snapshot</button>}
    </section>
    <section>
      <h3>Impact path</h3>
      {active ? <>
        <div className="route">{active.path.map((name,i) => <span key={name}>{i > 0 && <ArrowRight />}{name}</span>)}</div>
        <small>{active.status} · {active.path.length - 1} hops on this path</small>
        {active.distance < active.path.length - 1 && <p>A shorter optional route exists. The required route determines availability.</p>}
      </> : <small>{impacts.length ? 'Select an affected resource to trace the failure.' : 'No other resources depend on this source.'}</small>}
    </section>
    {impacts.length > 0 && <section>
      <div className="impactTitle"><h3>Affected resources</h3><select aria-label="Filter impact" value={filter} onChange={e => setFilter(e.target.value)}>
        {['All', 'Unavailable', 'Degraded'].map(s => <option key={s} value={s}>{s} ({impacts.filter(i => s === 'All' || i.status === s).length})</option>)}
      </select></div>
      {impacts.filter(i => filter === 'All' || i.status === filter).map(i =>
        <button key={i.name} aria-pressed={active === i} onClick={() => select(index.get(i.name)!)}>
          <span>{i.name}<small>{index.get(i.name)!.owner} · {i.distance === 1 ? 'Direct' : 'Indirect'}</small></span>
          <small data-impact={i.status}>{i.status}</small>
        </button>)}
    </section>}
    <section>
      <h3>Architecture at this revision</h3>
      <small>{report.dependents[source]} direct dependents · {cycles.length} cyclic groups · {isolated.length} isolated</small>
      {cycles.map(group => <p key={group[0]}>Cycle group · {group.join(', ')}</p>)}
      {isolated.length > 0 && <p>Isolated · {isolated.join(', ')}</p>}
    </section>
  </aside>
}

export function History({ records, open, close }: {
  records: Summary[], open: (id: string) => void, close: () => void
}) {
  return <aside className="impact history">
    <header><HistoryIcon />Saved simulations<button onClick={close} aria-label="Close history"><X /></button></header>
    <section>{!records.length && <div className="noHistory"><HistoryIcon /><h2>No saved simulations</h2><p>Run a simulation and save a snapshot to keep its map and impact report here.</p></div>}
      {records.map(r => <button key={r.id} onClick={() => open(r.id)}>
        <span>{r.source}<small>{new Date(r.createdAt).toLocaleString()}</small></span>
        <small>{r.count} affected</small><ChevronRight />
      </button>)}
    </section>
  </aside>
}
