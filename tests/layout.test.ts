import test from 'node:test'
import assert from 'node:assert/strict'
import { layout, type Resource } from '../apps/web/src/features/topology/layout.ts'

test('cycles and disconnected nodes each receive a distinct position', () => {
  const node = (name: string, needs: string[]): Resource => ({ name, needs, kind: 'App', owner: 'Team' })
  const graph = layout([node('A', ['B']), node('B', ['A']), node('C', []), node('D', ['C'])])
  assert.equal(graph.edges.length, 3)
  assert.equal(new Set(graph.nodes.map(n => n.x + ':' + n.y)).size, 4)
})
