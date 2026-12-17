import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze } from '../apps/api/src/domain/graph.ts'
import { seedWorkspace } from '../apps/api/src/commerce.ts'

test('commerce seed is repeatable and preserves existing records and casing', () => {
  const original = { name: 'product db', kind: 'Database' as const, owner: 'Custom', needs: [] }
  const result = seedWorkspace({ version: 3, resources: [original] })
  assert.equal(result.resources.length, 24)
  assert.equal(result.resources.reduce((n, r) => n + r.needs.length, 0), 22)
  assert.deepEqual(result.resources[0], original)
  assert.equal(result.resources.filter(r => r.needs.includes(original.name)).length, 2)
  assert.deepEqual(seedWorkspace(result), result)
})

test('sample data covers all environments without cross-environment dependencies', () => {
  const { resources } = seedWorkspace({ version: 0, resources: [] })
  assert.deepEqual(new Set(resources.map(r => r.environment)), new Set(['Production', 'Staging', 'Development']))
  for (const r of resources) {
    assert.ok(r.technology && r.criticality && r.description && r.tags?.length)
    for (const name of r.needs) assert.equal(resources.find(t => t.name === name)?.environment, r.environment)
  }
  const effects = (name: string) => analyze(resources, name).impacts.map(r => [r.name, r.status])
  assert.deepEqual(effects('Trace Collector'), [['Checkout Preview', 'Degraded']])
  assert.deepEqual(effects('Payment Sandbox'), [['Checkout Preview', 'Unavailable']])
})

test('backfills missing fields without replacing custom values or edited dependencies', () => {
  const seed = seedWorkspace({ version: 3, resources: [] })
  const edited = { ...seed.resources[0], id: crypto.randomUUID(), technology: 'Vue', tags: ['custom'],
    needs: ['Identity'], optional: ['Identity'], description: '' }
  delete edited.environment
  seed.resources[0] = edited
  const next = seedWorkspace(seed)
  assert.deepEqual(next.resources[0], { ...edited, environment: 'Production', description: next.resources[0].description })
  assert.ok(next.resources[0].description)
  assert.equal(next.version, 3)
  assert.deepEqual(seedWorkspace(next), next)
})
