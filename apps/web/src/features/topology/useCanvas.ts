import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { keyFor, layout, type Point, type Positions, type Resource } from './layout.ts'

const storage = 'ripple.positions.v1'
type Camera = Point & { scale: number }
const clamp = (n: number) => Math.max(.15, Math.min(2, n))

export function migratePositions(previous: Resource[], saved: Resource[]) {
  const entries = stored()
  previous.forEach((item, index) => {
    const before = keyFor(item)
    const after = keyFor(saved[index])
    if (before !== after && entries[before]) {
      entries[after] = entries[before]
      delete entries[before]
    }
  })
  localStorage.setItem(storage, JSON.stringify(entries))
}

function stored(): Positions {
  try {
    const entries = Object.entries(JSON.parse(localStorage.getItem(storage) ?? '{}') as Positions)
    return Object.fromEntries(entries.filter(([, p]) => Number.isFinite(p.x) && Number.isFinite(p.y)))
  } catch { return {} }
}

export function useCanvas(resources: Resource[], levels: Map<string, number> | undefined,
  current: Resource | undefined, simulation: boolean) {
  const canvas = useRef<HTMLDivElement>(null)
  const [positions, setPositions] = useState<Positions>(() => simulation ? {} : stored())
  useLayoutEffect(() => {
    if (!simulation) setPositions(stored())
  }, [resources, simulation])
  const [size, resize] = useState({ w: 0, h: 0 })
  const [manual, move] = useState<Camera>()
  const graph = layout(resources, levels, positions)
  const { left, top, width, height } = graph
  const { w, h } = size
  const fit = Math.min(1.15, w / width, Math.max(1, h - 64) / height)
  const scale = Math.max(w < 600 ? .85 : .45, fit)
  const camera = manual ?? { x: Math.max(0, (w - width * scale) / 2) - left * scale,
    y: (h - 40 - height * scale) / 2 - top * scale, scale }
  const drag = useRef<{ start: Point, origin: Point, item?: Resource, moved: boolean } | null>(null)
  const suppress = useRef(false)
  useLayoutEffect(() => {
    const element = canvas.current!
    const observer = new ResizeObserver(() => resize({ w: element.clientWidth, h: element.clientHeight }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const node = graph.nodes.find(n => n.item.name === current?.name)
    if (!node || !w) return
    const x = camera.x + (node.x + 96) * camera.scale
    const y = camera.y + (node.y + 34) * camera.scale
    if (x < 100 * camera.scale || x > w - 100 * camera.scale || y < 40 || y > h - 72)
      move({ x: camera.x + w / 2 - x, y: camera.y + h / 2 - y, scale: camera.scale })
  }, [current, w, h])
  function zoom(next: number, x = w / 2, y = h / 2) {
    const scale = clamp(next)
    const ratio = scale / camera.scale
    move({ x: x - (x - camera.x) * ratio, y: y - (y - camera.y) * ratio, scale })
  }
  useLayoutEffect(() => {
    const element = canvas.current!
    function wheel(e: WheelEvent) {
      e.preventDefault()
      const rect = element.getBoundingClientRect()
      zoom(camera.scale * Math.exp(-e.deltaY * .0016), e.clientX - rect.left, e.clientY - rect.top)
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  })
  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !e.isPrimary) return
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('.node')
    const node = graph.nodes.find(n => n.item.name === button?.title)
    const { x, y } = node ?? camera
    drag.current = { start: { x: e.clientX, y: e.clientY }, origin: { x, y }, item: node?.item, moved: false }
    suppress.current = false
    ;(button ?? e.currentTarget).setPointerCapture(e.pointerId)
  }
  function pointerMove(e: PointerEvent) {
    const d = drag.current
    if (!d || !e.isPrimary) return
    const dx = e.clientX - d.start.x
    const dy = e.clientY - d.start.y
    if (!d.moved && Math.hypot(dx, dy) < 5) return
    d.moved = true
    suppress.current = true
    if (!d.item) move({ x: d.origin.x + dx, y: d.origin.y + dy, scale: camera.scale })
    else {
      move(camera)
      const key = keyFor(d.item)
      setPositions(prev => ({ ...prev, [key]: { x: d.origin.x + dx / camera.scale, y: d.origin.y + dy / camera.scale } }))
    }
  }
  function end() {
    if (drag.current?.item && drag.current.moved && !simulation)
      localStorage.setItem(storage, JSON.stringify(positions))
    drag.current = null
  }
  function fitMap() {
    if (fit === scale) move(undefined)
    else move({ x: (w - width * fit) / 2 - left * fit, y: (h - 40 - height * fit) / 2 - top * fit, scale: fit })
  }
  function arrange() {
    if (!simulation) localStorage.removeItem(storage)
    setPositions({})
    move(undefined)
  }
  return { canvas, graph, camera, size, zoom, move, fitMap, arrange, suppress,
    events: { onPointerDown: start, onPointerMove: pointerMove, onPointerUp: end, onPointerCancel: end } }
}
