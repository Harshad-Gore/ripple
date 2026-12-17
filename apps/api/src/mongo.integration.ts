import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose from 'mongoose'
import { store } from './workspace.ts'
import type { Workspace } from '../../../packages/contracts/workspace.ts'

test('MongoDB persists a dependency across reconnects and rejects conflicting writes', async () => {
  const dbName = 'ripple_test_' + randomUUID().replaceAll('-', '')
  const connect = () => mongoose.connect('mongodb://127.0.0.1:27017', {
    dbName, serverSelectionTimeoutMS: 6000
  })
  const data: Workspace = { version: 0, resources: [
    { name: 'Store', kind: 'Database', owner: 'Data', needs: [] },
    { name: 'Orders', kind: 'Service', owner: 'Sales', needs: ['Store'] }
  ] }
  try {
    await connect()
    assert.deepEqual(await store.load(), { version: 0, resources: [] })
    assert.equal(await store.save(data), true)
    await mongoose.disconnect()
    await connect()
    assert.deepEqual(await store.load(), { ...data, version: 1 })
    assert.equal(await store.save(data), false)
    assert.equal(await store.save({ version: 1, resources: [] }), true)
    assert.deepEqual(await store.load(), { version: 2, resources: [] })
  } finally {
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName)
        await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  }
})
