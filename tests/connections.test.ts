import test from 'node:test'
import assert from 'node:assert/strict'
import { changeLink } from '../apps/web/src/features/topology/records.ts'
import type { Resource } from '../packages/contracts/workspace.ts'

const source: Resource = {
  name: 'Shop', kind: 'App', owner: 'Web', needs: ['API', 'Cache'], optional: ['Cache'], tags: ['web']
}
const resources: Resource[] = [source, ...['API', 'Cache', 'Auth'].map(name => ({
  name, owner: 'Platform', kind: 'Service' as const, needs: []
}))]
const link = { source, target: 'Auth', optional: true }

test('canvas changes preserve unrelated links, resource metadata and the original revision', () => {
  const [added] = changeLink(resources, link)
  assert.deepEqual(added.needs, ['API', 'Cache', 'Auth'])
  assert.deepEqual(added.optional, ['Cache', 'Auth'])
  const [moved] = changeLink(resources, { ...link, original: 'Cache' })
  assert.deepEqual(moved, { ...source, needs: ['API', 'Auth'], optional: ['Auth'] })
  assert.deepEqual(source.needs, ['API', 'Cache'])
  assert.deepEqual(source.optional, ['Cache'])
})

test('making a link required or removing it also clears optional metadata', () => {
  const existing = { ...link, original: 'Cache', target: 'Cache' }
  assert.deepEqual(changeLink(resources, { ...existing, optional: false })[0], { ...source, optional: [] })
  assert.deepEqual(changeLink(resources, { ...existing, target: '' })[0], { ...source, needs: ['API'], optional: [] })
})

test('canvas rejects self-links, missing endpoints, duplicate and stale connections', () => {
  for (const target of ['Shop', 'Unknown', 'API', '']) {
    assert.throws(() => changeLink(resources, { ...link, target }))
  }
  assert.throws(() => changeLink(resources, { ...link, original: 'Cache', target: 'API' }))
  assert.throws(() => changeLink(resources, { ...link, original: 'Gone' }))
  assert.throws(() => changeLink(resources, { ...link, source: { ...source } }))
})
