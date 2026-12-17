import { Rows3, AppWindow, Network, Box, Database, Layers, ArrowRight, X } from 'lucide-react'
import { layout, type Resource } from './layout.ts'

const icons = { App: AppWindow, API: Network, Service: Box, Database, Cache: Layers, Queue: Rows3 }

type Props = {
  resources: Resource[]
  items: Resource[]
  current?: Resource
  select: (item?: Resource) => void
}

function Label({ item }: { item: Resource }) {
  const Icon = icons[item.kind]
  return <><span className={'icon ' + item.kind}><Icon /></span>
    <span>{item.name}<small>{item.kind}</small></span></>
}

export function MapView({ resources, items, current, select }: Props) {
  const { nodes, edges, width, height } = layout(resources)
  return <div className="canvas">
    <div className="board" style={{ width, height }}>
      <svg width={width} height={height} aria-hidden="true">
        <defs>
          <marker id="arrow" markerWidth="6" markerHeight="8" refX="5" refY="4" orient="auto">
            <path d="M0 0L6 4L0 8Z" fill="var(--muted)" />
          </marker>
        </defs>
        {edges.map(({ from, to }) => {
          const middle = (from.x + 192 + to.x) / 2
          const active = from.item === current || to.item === current
          return <path key={from.item.name + ":" + to.item.name} fill="none" markerEnd="url(#arrow)"
            stroke={active ? 'var(--blue)' : 'var(--line)'} strokeWidth={active ? 2 : 1.5}
            d={from.x >= to.x ? `M${from.x + 96} ${from.y + 68} C${from.x + 96} ${from.y + 112} ${to.x - 40} ${to.y + 80} ${to.x - 3} ${to.y + 34}` : `M${from.x + 192} ${from.y + 34} C${middle} ${from.y + 34} ${middle} ${to.y + 34} ${to.x - 3} ${to.y + 34}`} />
        })}
      </svg>
      {nodes.map(({ item, x, y }) => <button title={item.name} key={item.name} className="node"
        style={{ left: x, top: y, opacity: items.includes(item) ? 1 : .35 }}
        aria-pressed={item === current} onClick={() => select(item)}>
        <Label item={item} />
      </button>)}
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

export function Inspector({ resources, current, select, edit }: Pick<Props, 'resources' | 'select'> & { edit: () => void } & { current: Resource }) {
  function links(title: string, items: Resource[]) {
    return <section><h3>{title} · {items.length}</h3>
      {items.length === 0 && <small>None in this map</small>}
      {items.map(item => <button key={item.name} onClick={() => select(item)}>
        {item.name}<ArrowRight size={14} /></button>)}
    </section>
  }
  return <aside>
    <header>Resource details<button onClick={() => select()} aria-label="Close details"><X /></button></header>
    <section><div className="identity"><Label item={current} /></div><p>Owner · {current.owner}</p><button onClick={edit}>Edit resource</button></section>
    {links('Depends on', resources.filter(r => current.needs.includes(r.name)))}
    {links('Used by', resources.filter(r => r.needs.includes(current.name)))}
  </aside>
}
