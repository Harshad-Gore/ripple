import { useLayoutEffect, useRef, useState } from 'react'
import { Minus, Plus, Maximize } from 'lucide-react'
import type { Report } from '../../../../../packages/contracts/analysis.ts'
import { Rows3, AppWindow, Network, Box, Database, Layers, ArrowRight, X } from 'lucide-react'
import { layout, type Resource } from './layout.ts'

const icons = { App: AppWindow, API: Network, Service: Box, Database, Cache: Layers, Queue: Rows3 }

type Props = {
  resources: Resource[]
  report?: Report
  items: Resource[]
  current?: Resource
  select: (item?: Resource) => void
}

function Label({ item }: { item: Resource }) {
  const Icon = icons[item.kind]
  return <><span className={'icon ' + item.kind}><Icon /></span>
    <span>{item.name}<small>{item.kind}</small></span></>
}

export function MapView({ resources, items, current, select, report }: Props) {
  const canvas = useRef<HTMLDivElement>(null)
  const [scale, zoom] = useState<number>()
  const [fit, resize] = useState(1)
  const [full, expand] = useState(false)
  const levels = report && !full ? new Map(report.impacts.map(i => [i.name, i.path.length - 1])) : undefined
  if (levels && report) levels.set(report.source, 0)
  const includeAll = !!levels && !items.some(item => levels.has(item.name))
  const visible = levels && !includeAll ? resources.filter(r => levels.has(r.name)).map(r => ({
    ...r, needs: r.needs.filter(name => levels.has(name))
  })) : resources
  const { nodes, edges, width, height } = layout(visible, includeAll ? undefined : levels)
  const factor = scale ?? fit
  useLayoutEffect(() => {
    const element = canvas.current!
    const observer = new ResizeObserver(() => {
      resize(Math.max(.55, Math.min(1, (element.clientWidth - 4) / width, (element.clientHeight - 4) / height)))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [width, height])
  useLayoutEffect(() => {
    if (current) canvas.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [current, factor])
  const statuses = new Map<string, string>(report?.impacts.map(i => [i.name, i.status]))
  if (report) statuses.set(report.source, 'Source')
  const path = report?.impacts.find(i => i.name === current?.name)?.path
  const onPath = (from: string, to: string) => path?.some((name, i) => name === to && path[i + 1] === from)
  return <div className="viewport">
    <div className="zoom">
      <button aria-label="Zoom out" onClick={() => zoom(Math.max(.35, factor - .1))}><Minus /></button>
      <button aria-label="Fit map" onClick={() => zoom(undefined)}><Maximize />{Math.round(factor * 100)}%</button>
      <button aria-label="Zoom in" onClick={() => zoom(Math.min(1.6, factor + .1))}><Plus /></button>
      {report && <button onClick={() => { expand(!full); zoom(undefined) }}>{full ? 'Affected only' : 'Full map'}</button>}
    </div>
    <div className="canvas" ref={canvas}>
    <div className="board" style={{ width, height, zoom: factor }}>
      <svg width={width} height={height} aria-hidden="true">
        <defs>
          <marker id="arrow" markerWidth="6" markerHeight="8" refX="5" refY="4" orient="auto">
            <path d="M0 0L6 4L0 8Z" fill="var(--muted)" />
          </marker>
        </defs>
        {edges.map(({ from, to }) => {
          const middle = (from.x + 192 + to.x) / 2
          const active = report ? (path ? onPath(from.item.name, to.item.name) :
            statuses.has(from.item.name) && statuses.has(to.item.name)) : from.item === current || to.item === current
          return <path key={from.item.name + ":" + to.item.name} fill="none" markerEnd="url(#arrow)"
            strokeDasharray={from.item.optional?.includes(to.item.name) ? '5 4' : undefined}
            stroke={active ? 'var(--blue)' : 'var(--line)'} strokeWidth={active ? 2 : 1.5}
            d={from.x >= to.x ? `M${from.x + 96} ${from.y + 68} C${from.x + 96} ${from.y + 112} ${to.x - 40} ${to.y + 80} ${to.x - 3} ${to.y + 34}` : `M${from.x + 192} ${from.y + 34} C${middle} ${from.y + 34} ${middle} ${to.y + 34} ${to.x - 3} ${to.y + 34}`} />
        })}
      </svg>
      {nodes.map(({ item, x, y }) => <button title={item.name} key={item.name} className="node" data-impact={statuses.get(item.name)}
        style={{ left: x, top: y, opacity: items.some(r => r.name === item.name) && (!report || statuses.has(item.name)) ? 1 : .4 }}
        aria-pressed={item.name === current?.name} onClick={() => select(resources.find(r => r.name === item.name))}>
        <Label item={item} />{statuses.has(item.name) && <small className="badge">{statuses.get(item.name)}</small>}
      </button>)}
    </div>
    </div>
  </div>
}

export function Catalog({ items, current, select }: Props) {
  return <div className="catalog">
    <div className="row"><b>Resource</b><b>Team</b><b>Dependencies</b></div>
    {items.map(item => <button className="row" key={item.name} aria-pressed={current === item}
      onClick={() => select(item)}>
      <span className="identity"><Label item={item} /></span>
      <span>{item.owner}</span><span>{item.needs.join(', ') || 'None'}</span>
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
      <button className="primary" onClick={simulate}>Simulate failure</button>
      <button onClick={edit}>Edit resource</button></section>
    {links('Depends on', resources.filter(r => current.needs.includes(r.name)))}
    {links('Used by', resources.filter(r => r.needs.includes(current.name)))}
  </aside>
}
