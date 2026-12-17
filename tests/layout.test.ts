import test from 'node:test'
import assert from 'node:assert/strict'
import { layout, type Resource } from '../apps/web/src/features/topology/layout.ts'

test('cycles and disconnected nodes each receive a distinct position', () => {
  const node = (name: string, needs: string[]): Resource => ({ name, needs, kind: 'App', owner: 'Team' })
  const graph = layout([node('A', ['B']), node('B', ['A']), node('C', []), node('D', ['C'])])
  assert.equal(graph.edges.length, 3)
  assert.equal(new Set(graph.nodes.map(n => n.x + ':' + n.y)).size, 4)
})

test('shared targets follow both consumers even when the two paths differ in length', () => {
  const resource = (name: string, needs: string[]): Resource => ({ name, needs, kind: 'Service', owner: 'Team' })
  const items = [resource('db', []), resource('api', ['db', 'orders']), resource('orders', ['db'])]
  const graph = layout(items)
  assert.ok(graph.edges.every(e => e.from.x < e.to.x))
  const moved = layout(items, undefined, { 'name:db': { x: -40, y: 65 } })
  assert.equal(moved.nodes[0].x, -40)
  assert.ok(moved.left < -40)
  assert.equal(moved.edges.filter(e => e.to.x === -40).length, 2)
})
