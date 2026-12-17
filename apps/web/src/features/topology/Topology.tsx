import { useState } from 'react'
import { ArrowUpDown, ArrowUp, ArrowDown, Pencil, Zap } from 'lucide-react'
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

export function Label({ item }: { item: Resource }) {
  const Icon = icons[item.kind]
  return <><span className={'icon ' + item.kind}><Icon /></span>
    <span>{item.name}<small>{item.kind}</small></span></>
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
      {values(item).slice(1).map((value,i) => <span key={i} data-priority={i === 2 ? value : undefined}>{value}</span>)}
    </button>)}
  </div>
}

export function Inspector({ resources, current, select, edit, simulate }: Pick<Props, 'resources' | 'select'> & { edit: () => void, simulate: () => void } & { current: Resource }) {
  function links(title: string, items: Resource[]) {
    return <section><h3>{title} · {items.length}</h3>
      {items.length === 0 && <small>None in this map</small>}
      {items.map(item => <button key={item.name} onClick={() => select(item)}>
        {item.name}{(title === 'Depends on' ? current.optional?.includes(item.name) : item.optional?.includes(current.name)) && <small>Optional</small>}<ArrowRight size={14} /></button>)}
    </section>
  }
  return <aside>
    <header>Resource details<button onClick={() => select()} aria-label="Close details"><X /></button></header>
    <section><div className="identity"><Label item={current} /></div><p>Owner · {current.owner}</p><small>{current.environment ?? 'Unspecified'} · {current.criticality ?? 'Standard'}</small>
      <p>{[current.technology, current.tags?.join(', ')].filter(Boolean).join(' · ')}</p>
      {current.description && <p>{current.description}</p>}
      {current.repository && <a href={current.repository} target="_blank" rel="noreferrer">Repository</a>}
      <button className="primary" onClick={simulate}><Zap />Simulate failure</button>
      <button className="edit" onClick={edit}><Pencil />Edit resource</button></section>
    {links('Depends on', resources.filter(r => current.needs.includes(r.name)))}
    {links('Used by', resources.filter(r => r.needs.includes(current.name)))}
  </aside>
}
