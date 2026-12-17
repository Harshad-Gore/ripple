import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../apps/api/src/app.ts'
import { validate, type Workspace } from '../packages/contracts/workspace.ts'

const db = { name: 'Database', kind: 'Database', owner: 'Data', needs: [] }
const api = { name: 'Gateway', kind: 'API', owner: 'Platform', needs: ['Database'] }
const valid = { version: 0, resources: [api, db] }

test('reject invalid graphs and metadata', () => {
  for (const resources of [[api], [db, db], [db, { ...db, name: 'database' }],
    [{ ...db, needs: ['Database'] }], [db, { ...api, needs: ['Database', 'Database'] }],
    [{ ...db, owner: ' ' }], [{ ...db, kind: 'Custom' }]])
    assert.throws(() => validate({ version: 0, resources }))
  assert.deepEqual(validate(valid), valid)
})

test('HTTP read, update, invalid data, stale writes and outage handling', async t => {
  let data: Workspace = { version: 0, resources: [] }
  const server = createApp(async () => { throw Error('private') }, {
    async load() { return data },
    async save(next) {
      if (next.version !== data.version) return false
      data = { ...next, version: next.version + 1 }
      return true
    }
  }).listen(0, '127.0.0.1')
  t.after(() => { server.close() })
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = 'http://127.0.0.1:' + address.port + '/api/v1/'
  const put = (body: unknown) => fetch(base + 'workspace', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  })
  assert.equal((await put({})).status, 400)
  assert.equal((await put(valid)).status, 200)
  assert.equal((await put(valid)).status, 409)
  assert.deepEqual(await (await fetch(base + 'workspace')).json(), { ...valid, version: 1 })
  const health = await fetch(base + 'health')
  assert.equal(health.status, 503)
  assert.deepEqual(await health.json(), { status: 'unavailable' })
})
