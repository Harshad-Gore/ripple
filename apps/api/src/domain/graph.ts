import type { Resource } from '../../../../packages/contracts/workspace.ts'
import type { Report, Impact } from '../../../../packages/contracts/analysis.ts'

type Link = { name: string, optional: boolean }
type Reverse = Map<string, Link[]>

function traverse(reverse: Reverse, source: string, requiredOnly: boolean) {
  const queue = [source]
  const visited = new Map([[source, { parent: '', distance: 0 }]])
  for (const current of queue) {
    for (const link of reverse.get(current)!) {
      if ((requiredOnly && link.optional) || visited.has(link.name)) continue
      visited.set(link.name, { parent: current, distance: visited.get(current)!.distance + 1 })
      queue.push(link.name)
    }
  }
  return visited
}

// Tarjan's algorithm groups mutually reachable resources without enumerating every cycle.
function cycleGroups(resources: Resource[]) {
  const graph = new Map(resources.map(r => [r.name, r.needs]))
  const index = new Map<string, number>()
  const low = new Map<string, number>()
  const active = new Set<string>()
  const stack: string[] = []
  const groups: string[][] = []

  function visit(name: string) {
    low.set(name, index.size)
    index.set(name, index.size)
    active.add(name)
    stack.push(name)
    for (const next of graph.get(name)!) {
      if (!index.has(next)) {
        visit(next)
        low.set(name, Math.min(low.get(name)!, low.get(next)!))
      } else if (active.has(next)) {
        low.set(name, Math.min(low.get(name)!, index.get(next)!))
      }
    }
    if (low.get(name) !== index.get(name)) return
    const group: string[] = []
    while (active.has(name)) {
      const member = stack.pop()!
      active.delete(member)
      group.push(member)
    }
    if (group.length > 1) groups.push(group.sort())
  }
  for (const name of graph.keys()) if (!index.has(name)) visit(name)
  return groups
}

export function analyze(resources: Resource[], source: string): Report {
  const reverse: Reverse = new Map(resources.map(r => [r.name, []]))
  if (!reverse.has(source)) throw Error('Unknown failure source.')
  for (const resource of resources) {
    const optional = new Set(resource.optional)
    for (const target of resource.needs)
      reverse.get(target)!.push({ name: resource.name, optional: optional.has(target) })
  }
  const all = traverse(reverse, source, false)
  const required = traverse(reverse, source, true)
  const impacts: Impact[] = []
  for (const [name, { distance }] of all) {
    if (name === source) continue
    // A longer required route overrides a shorter optional route for severity.
    const tree = required.has(name) ? required : all
    const path = []
    for (let node = name; node; node = tree.get(node)!.parent) path.push(node)
    impacts.push({ name, distance, status: required.has(name) ? 'Unavailable' : 'Degraded', path: path.reverse() })
  }
  return {
    source, impacts, cycles: cycleGroups(resources),
    isolated: resources.filter(r => !r.needs.length && !reverse.get(r.name)!.length).map(r => r.name),
    dependents: Object.fromEntries([...reverse].map(([name, links]) => [name, links.length]))
  }
}
