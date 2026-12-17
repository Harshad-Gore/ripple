import type { Resource } from '../../../../../packages/contracts/workspace.ts'
export type { Resource }

export type Point = { x: number, y: number }
export type Positions = Record<string, Point>
export const keyFor = (r: Resource) => r.id ?? 'name:' + r.name

// Place shared targets after their deepest consumer. Break a cycle only for positioning.
function columns(resources: Resource[]) {
  const incoming = new Map(resources.map(r => [r.name, 0]))
  const index = new Map(resources.map(r => [r.name, r]))
  for (const r of resources) for (const target of r.needs)
    incoming.set(target, incoming.get(target)! + 1)
  const queue = resources.filter(r => !incoming.get(r.name))
  const depth = new Map<string, number>()
  const done = new Set<string>()
  for (let i = 0; done.size < resources.length; i++) {
    const item = queue[i] ?? resources.find(r => !done.has(r.name))!
    if (!queue[i]) queue.push(item)
    done.add(item.name)
    const column = depth.get(item.name) ?? 0
    depth.set(item.name, column)
    for (const name of item.needs) {
      if (done.has(name)) continue
      depth.set(name, Math.max(column + 1, depth.get(name) ?? 0))
      incoming.set(name, incoming.get(name)! - 1)
      if (!incoming.get(name)) queue.push(index.get(name)!)
    }
  }
  return depth
}

export function layout(resources: Resource[], levels?: Map<string, number>, positions: Positions = {}) {
  const depth = columns(resources)
  if (levels) {
    const last = Math.max(...levels.values())
    for (const [name, level] of levels) depth.set(name, last - level)
  }
  const groups = new Map<number, Resource[]>()
  for (const item of resources) {
    const col = depth.get(item.name)!
    groups.set(col, [...groups.get(col) ?? [], item])
  }
  if (!levels) {
    for (const [col, group] of groups) {
      const next = groups.get(col + 1)
      if (!next) continue
      while (group.length > next.length + 1) {
        const i = group.findIndex(r => !r.needs.length)
        if (i < 0) break
        const [leaf] = group.splice(i, 1)
        depth.set(leaf.name, col + 1)
        next.push(leaf)
      }
    }
  }
  // Order siblings by the mean row of their neighbours to reduce crossings.
  const rows = new Map<string, number>()
  const ordered = [...groups.keys()].sort((a,b) => a-b)
  for (const forward of [true, false, true]) {
    for (const col of forward ? ordered : [...ordered].reverse()) {
      const group = groups.get(col)!
      const scores = new Map(group.map(item => {
        const names = forward ? resources.filter(r => r.needs.includes(item.name)).map(r => r.name) : item.needs
        const values = names.filter(n => rows.has(n)).map(n => rows.get(n)!)
        return [item.name, values.length ? values.reduce((a,b) => a+b, 0) / values.length : rows.get(item.name) ?? 0]
      }))
      group.sort((a,b) => scores.get(a.name)! - scores.get(b.name)!)
      group.forEach((r,i) => rows.set(r.name, i - (group.length - 1) / 2))
    }
  }
  const center = Math.max(0, ...rows.values()) * 98 + 36
  const nodes = resources.map(item => ({
    item, ...(positions[keyFor(item)] ?? { x: 32 + depth.get(item.name)! * 264, y: center + rows.get(item.name)! * 98 })
  }))
  const index = new Map(nodes.map(node => [node.item.name, node]))
  const edges = nodes.flatMap(from => from.item.needs.map(name => ({ from, to: index.get(name)! })))
  const left = Math.min(...nodes.map(n => n.x), nodes.length ? Infinity : 0) - 32
  const top = Math.min(...nodes.map(n => n.y), nodes.length ? Infinity : 0) - 36
  const width = Math.max(0, ...nodes.map(n => n.x - left)) + 224
  const height = Math.max(0, ...nodes.map(n => n.y - top)) + 104
  return { nodes, edges, left, top, width, height }
}
