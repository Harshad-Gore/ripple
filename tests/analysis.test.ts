import { upsert } from '../apps/web/src/features/topology/records.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { analyze } from '../apps/api/src/domain/graph.ts'
import { createApp } from '../apps/api/src/app.ts'
import { seedWorkspace } from '../apps/api/src/commerce.ts'
import { validate, type Resource } from '../packages/contracts/workspace.ts'
import type { Snapshot } from '../packages/contracts/analysis.ts'

const node = (name: string, needs: string[] = [], optional: string[] = []): Resource =>
  ({ name, needs, optional, kind: 'API', owner: 'Core' })

test('optional paths degrade transitively and required routes override shorter optional links', () => {
  const resources = [node('db'), node('a', ['db'], ['db']), node('b', ['a']), node('c', ['db']),
    node('d', ['db', 'c'], ['db']), node('e', ['d'])]
  const result = analyze(resources, 'db')
  assert.deepEqual(result.impacts.filter(i => i.status === 'Degraded').map(i => i.name), ['a', 'b'])
  assert.deepEqual(result.impacts.find(i => i.name === 'd'),
    { name: 'd', status: 'Unavailable', distance: 1, path: ['db', 'c', 'd'] })
  assert.equal(result.impacts.find(i => i.name === 'e')?.status, 'Unavailable')
})

test('cycles terminate, isolated nodes have no impact, and sources are excluded', () => {
  const resources = [node('a', ['b']), node('b', ['a']), node('c', ['a', 'b']), node('solo')]
  const result = analyze(resources, 'a')
  assert.deepEqual(result.cycles, [['a', 'b']])
  assert.deepEqual(result.isolated, ['solo'])
  assert.deepEqual(result.impacts.map(i => i.name), ['b', 'c'])
  assert.equal(analyze(resources, 'solo').impacts.length, 0)
  assert.throws(() => analyze(resources, 'missing'))
})

test('commerce graph counts shared dependents once and uses shortest routes', () => {
  const result = analyze(seedWorkspace({ version: 0, resources: [] }).resources, 'Product DB')
  assert.equal(result.dependents['Product DB'], 2)
  assert.equal(result.impacts.length, 6)
  assert.deepEqual(result.impacts.find(i => i.name === 'Storefront')?.path,
    ['Product DB', 'Catalog', 'Commerce Gateway', 'Storefront'])
})

test('validation keeps optional links and metadata, rejects dangling optional links and duplicate IDs', () => {
  const id = crypto.randomUUID()
  const resource = { ...node('a', ['db'], ['db']), id, environment: 'Staging', criticality: 'High', tags: ['api'] }
  const input = { version: 1, resources: [resource, node('db')] }
  assert.deepEqual(validate(input), input)
  assert.throws(() => validate({ version: 1, resources: [node('a', [], ['db']), node('db')] }))
  assert.throws(() => validate({ version: 1, resources: [resource, { ...node('db'), id }] }))
})

test('HTTP previews are read-only and saved simulations retain their original workspace', async t => {
  let workspace = { version: 1, resources: [node('db'), node('api', ['db'])] }
  const saved = new Map<string, Snapshot>()
  const server = createApp(async () => true, { load: async () => workspace, save: async () => false }, {
    async insert(item) { saved.set(item.id, item) },
    async find(id) { return saved.get(id) ?? null },
    async list() { return [...saved.values()].map(s => ({ id: s.id, createdAt: s.createdAt, source: s.report.source, count: s.report.impacts.length })) }
  }).listen(0, '127.0.0.1')
  t.after(() => { server.close() })
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const url = 'http://127.0.0.1:' + address.port + '/api/v1/simulations'
  const post = (body: unknown) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  assert.equal((await post({})).status, 400)
  assert.equal((await post({ source: 'absent', version: 1 })).status, 404)
  const request = { source: 'db', version: 1 }
  assert.equal((await post(request)).status, 200)
  assert.equal(saved.size, 0)
  const response = await post({ ...request, save: true })
  assert.equal(response.status, 201)
  const snapshot = await response.json()
  workspace = { version: 2, resources: [] }
  assert.equal((await post(request)).status, 409)
  assert.deepEqual(await (await fetch(url + '/' + snapshot.id)).json(), snapshot)
  assert.equal((await (await fetch(url)).json())[0].count, 1)
  assert.equal((await fetch(url + '/missing')).status, 404)
})

test('renaming rewrites required and optional references together', () => {
  const db = { ...node('db'), id: crypto.randomUUID() }
  const resources = [db, node('a', ['db'], ['db']), node('b', ['db'])]
  const next = upsert(resources, { ...db, name: 'Storage' }, db)
  assert.equal(next[0].id, db.id)
  assert.deepEqual(next[1].optional, ['Storage'])
  assert.deepEqual(next[2].needs, ['Storage'])
  assert.equal(analyze(next, 'Storage').impacts.length, 2)
})
