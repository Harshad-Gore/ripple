import mongoose from 'mongoose'
import { isDeepStrictEqual } from 'node:util'
import { store } from './workspace.ts'
import { seedWorkspace } from './commerce.ts'

try {
  await mongoose.connect('mongodb://127.0.0.1:27017/ripple', { serverSelectionTimeoutMS: 3500 })
  const current = await store.load()
  const next = seedWorkspace(current)
  const count = next.resources.length - current.resources.length
  if (count && !await store.save(next)) throw Error('Workspace changed. Retry npm run seed.')
  const saved = await store.load()
  if (!isDeepStrictEqual(saved.resources, next.resources))
    throw Error('Workspace changed during verification. Reload and inspect the catalog.')
  const links = saved.resources.reduce((sum, item) => sum + item.needs.length, 0)
  console.log('Added %d resources. Verified %d resources and %d links in local Ripple.', count, saved.resources.length, links)
} finally {
  await mongoose.disconnect()
}
