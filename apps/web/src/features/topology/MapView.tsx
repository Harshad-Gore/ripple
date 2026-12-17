import { useState } from 'react'
import { Minus, Plus, Maximize, LayoutGrid, Map as MapIcon, Focus } from 'lucide-react'
import { Label, type Props } from './Topology.tsx'
import { useCanvas } from './useCanvas.ts'
import type { Point } from './layout.ts'
import './map.css'

function curve(a: Point, b: Point, nodes: Point[]) {
  const x = a.x + 192, y = a.y + 34, end = b.x - 4, bottom = b.y + 34
  const blockers = nodes.filter(n => n.x > x && n.x + 192 < end)
  if (blockers.length) {
    const target = (y + bottom) / 2
    const lanes = [target, ...blockers.flatMap(n => [n.y - 14, n.y + 82])]
    const lane = lanes.filter(v => blockers.every(n => v < n.y - 9 || v > n.y + 77))
      .sort((p,q) => Math.abs(p - target) - Math.abs(q - target))[0]
    return 'M' + x + ' ' + y + ' C' + (x+48) + ' ' + y + ' ' + (x+24) + ' ' + lane + ' ' + (x+64) + ' ' + lane +
      ' H' + (end-64) + ' C' + (end-24) + ' ' + lane + ' ' + (end-48) + ' ' + bottom + ' ' + end + ' ' + bottom
  }
  if (x < end) {
    const mid = (x + end) / 2
    return 'M' + x + ' ' + y + ' C' + mid + ' ' + y + ' ' + mid + ' ' + bottom + ' ' + end + ' ' + bottom
  }
  const lane = Math.max(a.y, b.y) + 87
  return 'M' + x + ' ' + y + ' q24 0 24 24 V' + (lane - 12) + ' q0 12 -12 12 H' + (end - 12) +
    ' q-12 0 -12 -12 V' + (bottom + 18) + ' q0 -18 24 -18'
}

export function MapView({ resources, items, current, select, report }: Props) {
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
  const neighbours = new Set([current?.name, ...current?.needs ?? [],
    ...resources.filter(r => current && r.needs.includes(current.name)).map(r => r.name)])
  return <div className="viewport">
    <div className="canvas" ref={canvas} {...events} style={{ backgroundPosition: x + 'px ' + y + 'px' }}
      onClick={e => { if (!suppress.current && e.target === e.currentTarget) select(undefined) }}>
      <div className="board" style={{ transform: 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')' }}>
        <svg width="1" height="1" aria-hidden="true" className="wires">
          <defs>
            {['line', 'blue'].map(color => <marker key={color} id={color} markerWidth="7" markerHeight="8"
              refX="6" refY="4" orient="auto"><path d="M0 0L7 4L0 8Z" fill={'var(--' + color + ')'} /></marker>)}
          </defs>
          {edges.map(({ from, to }) => {
            const a = from.item.name, b = to.item.name
            const active = report ? (path ? path.some((name, i) => name === b && path[i + 1] === a) :
              statuses.has(a) && statuses.has(b)) : a === current?.name || b === current?.name
            const color = active ? 'blue' : 'line'
            return <path key={a + ':' + b} fill="none" markerEnd={'url(#' + color + ')'}
              strokeDasharray={from.item.optional?.includes(b) ? '5 4' : undefined}
              stroke={'var(--' + color + ')'} strokeWidth={active ? 2.3 : 1.6} d={curve(from, to, nodes)} />
          })}
        </svg>
        {nodes.map(({ item, x, y }) => {
          const dim = !matches.has(item.name) || (report ? !statuses.has(item.name) : current && !neighbours.has(item.name))
          return <button title={item.name} key={item.name} className="node" data-impact={statuses.get(item.name)}
            style={{ left: x, top: y, opacity: dim ? .46 : 1 }}
            aria-pressed={item.name === current?.name} onClick={e => {
              if (!e.detail || !suppress.current) select(resources.find(r => r.name === item.name))
            }}>
            <Label item={item} />
            {statuses.has(item.name) && <small className="badge">{statuses.get(item.name)}</small>}
          </button>
        })}
      </div>
    </div>
    <div className="zoom">
      <button title="Zoom out" onClick={() => zoom(scale / 1.2)}><Minus /></button>
      <button title="Reset zoom" onClick={() => zoom(1)}>{Math.round(scale * 100)}%</button>
      <button title="Zoom in" onClick={() => zoom(scale * 1.2)}><Plus /></button>
      <button title="Fit map" onClick={fitMap}><Maximize /></button>
      <button title="Restore automatic layout" onClick={arrange}><LayoutGrid /></button>
      <button title="Minimap" aria-pressed={mini} onClick={() => {
        localStorage.rippleMini = String(!mini); toggle(!mini)
      }}><MapIcon /></button>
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
