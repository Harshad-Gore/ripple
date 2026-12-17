import { Fragment, useState } from 'react'
import { Link2, Minus, Plus, Maximize, LayoutGrid, Map as MapIcon, Focus } from 'lucide-react'
import { Label, type Props } from './Topology.tsx'
import { useCanvas } from './useCanvas.ts'
import { curve, shaft } from './connector.ts'
import { useConnections } from './Connections.tsx'
import type { Resource } from './layout.ts'
import './map.css'

export function MapView({ resources, items, current, select, report, saveLink }: Props & {
  saveLink?: (next: Resource[]) => Promise<void>
}) {
  const links = useConnections(resources, saveLink)
  const { draft, drag, picking } = links
  const [hover, highlight] = useState<string>()
  const [full, expand] = useState(false)
  const [mini, toggle] = useState(localStorage.rippleMini === 'true')
  const levels = report && !full ? new Map(report.impacts.map(i => [i.name, i.path.length - 1])) : undefined
  if (levels && report) levels.set(report.source, 0)
  const focused = levels && items.some(r => levels.has(r.name)) ? levels : undefined
  const visible = focused ? resources.filter(r => focused.has(r.name)).map(r => ({
    ...r, needs: r.needs.filter(name => focused.has(name))
  })) : resources
  const { canvas, graph, camera, size, zoom, move, fitMap, arrange, suppress, events } =
    useCanvas(visible, focused, current, !!report)
  const { nodes, edges, width, height, left, top } = graph
  const { x, y, scale } = camera
  const matches = new Set(items.map(r => r.name))
  const statuses = new Map<string, string>(report?.impacts.map(i => [i.name, i.status]))
  if (report) statuses.set(report.source, 'Source')
  const path = report?.impacts.find(i => i.name === current?.name)?.path
  const focus = drag?.source.name ?? draft?.source.name ?? current?.name ?? hover
  const start = nodes.find(n => n.item === (drag?.source ?? draft?.source))
  const end = nodes.find(n => n.item.name === (drag ? drag.over : draft?.target))
  const neighbours = new Set([current?.name, ...current?.needs ?? [],
    ...resources.filter(r => current && r.needs.includes(current.name)).map(r => r.name)])
  return <div className="viewport">
    <div className="canvas" ref={canvas} {...events} style={{ backgroundPosition: x + 'px ' + y + 'px' }}
      onClick={e => { if (!suppress.current && e.target === e.currentTarget) (draft || picking) ? links.cancel() : select(undefined) }}>
      <div className="board" style={{ transform: 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')' }}>
        <svg width="1" height="1" aria-hidden="true" className="wires">
          <defs>
            {['line', 'blue'].map(color => <marker key={color} id={color} markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10"
              refX="2" refY="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill={'var(--' + color + ')'} /></marker>)}
          </defs>
          {edges.map(({ from, to }) => {
            const a = from.item.name, b = to.item.name
            const selected = draft?.source.name === a && draft.original === b
            const line = curve(from, to, nodes)
            const active = draft ? selected : report ? (path ? path.some((name, i) => name === b && path[i + 1] === a) :
              statuses.has(a) && statuses.has(b)) : a === focus || b === focus
            const color = active ? 'blue' : 'line'
            return <g key={JSON.stringify([a,b])} fill="none" stroke={'var(--' + color + ')'} strokeWidth={active ? 2.3 : 1.6}>
              <path d={line} strokeDasharray={from.item.optional?.includes(b) ? '5 4' : undefined} />
              <path d={shaft(to)} markerEnd={'url(#' + color + ')'} strokeLinecap="round" />
              {saveLink && <path className="wireHit" d={line + ' ' + shaft(to)}
                onPointerDown={e => e.stopPropagation()} onClick={() => links.choose(from.item, b)}>
                <title>{a} → {b}</title>
              </path>}
            </g>
          })}
          {start && (drag || (end && draft?.original !== end.item.name)) && <path fill="none"
            stroke="var(--blue)" strokeWidth="2" strokeDasharray="5 4"
            markerEnd={end && end !== start ? 'url(#blue)' : undefined}
            d={end && end !== start ? curve(start, end, nodes) + ' ' + shaft(end)
              : drag ? 'M' + (start.x + 192) + ' ' + (start.y + 34) + ' L' + drag.point.x + ' ' + drag.point.y : ''} />}
        </svg>
        {nodes.map(({ item, x, y }) => {
          const dim = !matches.has(item.name) || (report ? !statuses.has(item.name) : current && !neighbours.has(item.name))
          return <Fragment key={item.name}>
            <button title={item.name} data-link={item === start?.item ? 'source' : item === end?.item ? 'target' : undefined} className="node" data-impact={statuses.get(item.name)}
              data-output={!saveLink && item.needs.length > 0} onPointerEnter={e => { if (e.pointerType === 'mouse' && !e.buttons) highlight(item.name) }}
              onPointerLeave={() => highlight(undefined)}
              style={{ left: x, top: y, opacity: !draft && !drag && !picking && dim ? .46 : 1 }}
              aria-pressed={item.name === current?.name} onClick={e => {
                if (e.detail && suppress.current) return
                if (draft || picking) links.target(item)
                else select(resources.find(r => r.name === item.name))
              }}>
              <Label item={item} detail={item.kind + ' · ' + item.owner} />
              {statuses.has(item.name) && <small className="badge">{statuses.get(item.name)}</small>}
            </button>
            {saveLink && <button className="port" title={'Connect from ' + item.name}
              style={{ left: x + 180, top: y + 22 }} {...links.port(item)} />}
          </Fragment>
        })}
      </div>
    </div>
    {links.controls}
    <div className="zoom" role="group" aria-label="Map controls">
      <button title="Zoom out" onClick={() => zoom(scale / 1.2)}><Minus /></button>
      <button title="Reset zoom" onClick={() => zoom(1)}>{Math.round(scale * 100)}%</button>
      <button title="Zoom in" onClick={() => zoom(scale * 1.2)}><Plus /></button>
      <button title="Fit map" onClick={fitMap}><Maximize /></button>
      <button title="Restore automatic layout" onClick={arrange}><LayoutGrid /></button>
      <button title="Minimap" aria-pressed={mini} onClick={() => {
        localStorage.rippleMini = String(!mini); toggle(!mini)
      }}><MapIcon /></button>
      {saveLink && <button title="Connect resources" aria-pressed={picking || !!draft}
        onClick={picking || draft ? links.cancel : links.begin}><Link2 /></button>}
      {report && <button onClick={() => { expand(!full); arrange() }}><Focus />{full ? 'Affected only' : 'Full map'}</button>}
    </div>
    {mini && <svg className="mini" aria-label="Map overview" viewBox={[left, top, width, height].join(' ')}
      onClick={e => {
        const svg = e.currentTarget
        const cursor = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse())
        move({ x: size.w / 2 - cursor.x * scale, y: size.h / 2 - cursor.y * scale, scale })
      }}>
      {nodes.map(n => <rect key={n.item.name} x={n.x} y={n.y} width="192" height="68" rx="10"
        fill={n.item.name === current?.name ? 'var(--blue)' : 'var(--line)'} />)}
      <rect x={-x / scale} y={-y / scale} width={size.w / scale} height={size.h / scale}
        fill="var(--blue)" fillOpacity=".08" stroke="var(--blue)" strokeWidth="6" />
    </svg>}
  </div>
}
