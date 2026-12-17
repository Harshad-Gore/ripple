import type { Resource } from '../../../../../packages/contracts/workspace.ts'
export type { Resource }

export function layout(resources: Resource[], levels?: Map<string, number>) {
  const depth = new Map<string, number>()
  const targets = new Set(resources.flatMap(r => r.needs))
  const queue = resources.filter(r => !targets.has(r.name))
  if (!queue.length && resources.length) queue.push(resources[0])
  for (const item of queue) depth.set(item.name, 0)
  const index = new Map(resources.map(r => [r.name, r]))
  for (const root of [...queue, ...resources]) {
    if (!queue.length && !depth.has(root.name)) {
      depth.set(root.name, 0)
      queue.push(root)
    }
    while (queue.length) {
      const item = queue.shift()!
      for (const name of item.needs) {
        if (depth.has(name)) continue
        depth.set(name, depth.get(item.name)! + 1)
        queue.push(index.get(name)!)
      }
    }
  }
  if (levels) {
    const last = Math.max(...levels.values())
    for (const [name, level] of levels) depth.set(name, last - level)
  }
  const counts = new Map<number, number>()
  for (const column of depth.values()) counts.set(column, (counts.get(column) ?? 0) + 1)
  const tallest = Math.max(0, ...counts.values())
  const rows = new Map<number, number>()
  const nodes = resources.map(item => {
    const col = depth.get(item.name) ?? 0
    const row = rows.get(col) ?? 0
    rows.set(col, row + 1)
    return { item, x: 32 + col * 246, y: 48 + (row + (tallest - counts.get(col)!) / 2) * 116 }
  })
  const edges = nodes.flatMap(from => from.item.needs.map(name => ({
    from, to: nodes.find(n => n.item.name === name)!
  })))
  return { nodes, edges, width: Math.max(0, ...nodes.map(n => n.x)) + 224,
    height: Math.max(0, ...nodes.map(n => n.y)) + 130 }
}
