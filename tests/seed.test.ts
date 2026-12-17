import test from 'node:test'
import assert from 'node:assert/strict'
import { seedWorkspace } from '../apps/api/src/commerce.ts'

test('commerce seed is repeatable and preserves existing records and casing', () => {
  const original = { name: 'product db', kind: 'Database' as const, owner: 'Custom', needs: [] }
  const result = seedWorkspace({ version: 3, resources: [original] })
  assert.equal(result.resources.length, 18)
  assert.equal(result.resources.reduce((n, r) => n + r.needs.length, 0), 18)
  assert.deepEqual(result.resources[0], original)
  assert.equal(result.resources.filter(r => r.needs.includes(original.name)).length, 2)
  assert.deepEqual(seedWorkspace(result), result)
})
