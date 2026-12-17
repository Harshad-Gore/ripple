import { history, simulationRoutes, type History } from './simulations.ts'
import { validate } from '../../../packages/contracts/workspace.ts'
import { store, type Store } from './workspace.ts'
import express from 'express'
import { readiness } from '../../../packages/contracts/health.ts'

export function createApp(ping: () => Promise<unknown>, repository: Store = store, records: History = history) {
  const app = express()
  app.disable('x-powered-by')
  app.get('/api/v1/health', async (_req, res) => {
    const result = await readiness(ping)
    res.set('Cache-Control', 'no-store').status(result.status === 'ready' ? 200 : 503).json(result)
  })
  app.use(express.json({ limit: '2mb' }))
  app.use('/api/v1/simulations', simulationRoutes(repository, records))
  app.get('/api/v1/workspace', async (_req, res) => {
    res.set('Cache-Control', 'no-store').json(await repository.load())
  })
  app.put('/api/v1/workspace', async (req, res) => {
    let next
    try {
      next = validate(req.body)
    } catch (error) {
      res.status(400).json({ error: (error as Error).message })
      return
    }
    if (!await repository.save(next)) {
      res.status(409).json({ error: 'Workspace changed. Reload before editing.' })
      return
    }
    res.json({ ...next, version: next.version + 1 })
  })
  const handleError: express.ErrorRequestHandler = (error, _req, res, _next) => {
    if (error.status === 400 || error.status === 413) {
      res.status(error.status).json({ error: 'Invalid or oversized JSON.' })
      return
    }
    res.status(503).json({ error: 'Storage unavailable. Check MongoDB and retry.' })
  }
  app.use(handleError)
  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' })
  })
  return app
}
