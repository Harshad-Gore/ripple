import { useState } from 'react'
import { ChevronRight, ExternalLink, Users, Layers3, Activity, Cpu, ArrowUpDown, ArrowUp, ArrowDown, Pencil, Zap } from 'lucide-react'
import type { Report } from '../../../../../packages/contracts/analysis.ts'
import { Rows3, AppWindow, Network, Box, Database, Layers, ArrowRight, X } from 'lucide-react'
import type { Resource } from './layout.ts'

const icons = { App: AppWindow, API: Network, Service: Box, Database, Cache: Layers, Queue: Rows3 }

export type Props = {
  resources: Resource[]
  report?: Report
  items: Resource[]
  current?: Resource
  select: (item?: Resource) => void
}

export function Label({ item, detail }: { item: Resource, detail?: string }) {
  return <><ResourceIcon item={item} />
    <span>{item.name}<small>{detail ?? item.kind}</small></span></>
}


export function ResourceIcon({ item }: { item: Resource }) {
  const Icon = icons[item.kind]
  return <span className={'icon ' + item.kind}><Icon /></span>
}

function Priority({ value }: { value: string }) {
  const rank = ['Low','Standard','High','Critical'].indexOf(value)
  return <span className="priority" data-priority={value}>
    <span className="bars" aria-hidden="true">{[0,1,2,3].map(i => <i key={i} style={{ height: 4 + i * 3, opacity: i <= rank ? 1 : .24 }} />)}</span>{value}
  </span>
}

export function Catalog({ resources, items, current, select }: Props) {
  const [sort, order] = useState({ key: 'Resource', direction: 1 })
  const counts = new Map<string, number>()
  for (const r of resources) for (const name of r.needs) counts.set(name, (counts.get(name) ?? 0) + 1)
  const columns = ['Resource', 'Owner', 'Environment', 'Criticality', 'Depends on', 'Used by']
  const values = (r: Resource) => [r.name, r.owner, r.environment ?? 'Unspecified', r.criticality ?? 'Standard', r.needs.length, counts.get(r.name) ?? 0]
  const sorted = [...items].sort((a,b) => {
    const index = columns.indexOf(sort.key)
    if (index === 3) {
      const ranks = ['Low', 'Standard', 'High', 'Critical']
      return (ranks.indexOf(a.criticality ?? 'Standard') - ranks.indexOf(b.criticality ?? 'Standard')) * sort.direction
    }
    return String(values(a)[index]).localeCompare(String(values(b)[index]), undefined, { numeric: true }) * sort.direction
  })
  return <div className="catalog">
    <div className="row">{columns.map(key => {
      const Icon = key !== sort.key ? ArrowUpDown : sort.direction > 0 ? ArrowUp : ArrowDown
      return <button key={key} onClick={() => order({ key, direction: key === sort.key ? -sort.direction : 1 })}>{key}<Icon /></button>
    })}</div>
    {sorted.map(item => <button className="row" key={item.name} aria-pressed={current === item}
      onClick={() => select(item)}>
      <span className="identity"><Label item={item} /></span>
      <span className="owner"><Users />{item.owner}</span>
      <span className="environment">{item.environment ?? '—'}</span>
      <Priority value={item.criticality ?? 'Standard'} />
      <span className="number">{item.needs.length}</span>
      <span className="number">{counts.get(item.name) ?? 0}<ChevronRight /></span>
    </button>)}
  </div>
}

export function Inspector({ resources, current, select, edit, simulate }: Pick<Props, 'resources' | 'select'> & { edit: () => void, simulate: () => void } & { current: Resource }) {
  function links(title: string, items: Resource[]) {
    return <section className="relations"><h3>{title}<span>{items.length}</span></h3>
      {items.length === 0 && <small>No connections</small>}
      {items.map(item => <button key={item.name} onClick={() => select(item)}>
        <ResourceIcon item={item} /><span>{item.name}</span>
        {(title === 'Depends on' ? current.optional?.includes(item.name) : item.optional?.includes(current.name)) && <small>Optional</small>}
        <ArrowRight size={14} /></button>)}
    </section>
  }
  return <aside className="inspector">
    <header>Resource details<button onClick={() => select()} aria-label="Close details"><X /></button></header>
    <section>
      <div className="identity"><Label item={current} /></div>
      {current.description && <p>{current.description}</p>}
      <dl>
        <dt><Users />Owner</dt><dd>{current.owner}</dd>
        <dt><Layers3 />Environment</dt><dd>{current.environment ?? 'Unspecified'}</dd>
        <dt><Activity />Criticality</dt><dd><Priority value={current.criticality ?? 'Standard'} /></dd>
        {current.technology && <><dt><Cpu />Technology</dt><dd>{current.technology}</dd></>}
      </dl>
      {!!current.tags?.length && <p className="tags">{current.tags.map(tag => <span key={tag}>{tag}</span>)}</p>}
      {current.repository && <p><a href={current.repository} target="_blank" rel="noreferrer">Repository <ExternalLink size={12} /></a></p>}
      <div className="resourceActions">
        <button className="primary" onClick={simulate}><Zap />Simulate failure</button>
        <button className="outline" onClick={edit} title="Edit resource"><Pencil />Edit</button>
      </div>
    </section>
    {links('Depends on', resources.filter(r => current.needs.includes(r.name)))}
    {links('Used by', resources.filter(r => r.needs.includes(current.name)))}
  </aside>
}
