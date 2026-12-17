import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { Router } from 'express'
import type { Snapshot, Summary } from '../../../packages/contracts/analysis.ts'
import type { Store } from './workspace.ts'
import { analyze } from './domain/graph.ts'

export interface History {
  insert(snapshot: Snapshot): Promise<void>
  list(): Promise<Summary[]>
  find(id: string): Promise<Snapshot | null>
}

const model = mongoose.model('Simulation', new mongoose.Schema({
  id: { type: String, unique: true },
  createdAt: { type: String, index: true },
  workspace: mongoose.Schema.Types.Mixed,
  report: mongoose.Schema.Types.Mixed,
  source: String,
  count: Number
}, { bufferCommands: false, versionKey: false, id: false }))

export const history: History = {
  async insert(snapshot) {
    await model.create({ ...snapshot, source: snapshot.report.source, count: snapshot.report.impacts.length })
  },
  async list() {
    return model.find({}, '-_id id createdAt source count').sort({ createdAt: -1 }).limit(50).lean<Summary[]>()
  },
  async find(id) {
    return model.findOne({ id }, '-_id id createdAt workspace report').lean<Snapshot>()
  }
}

export function simulationRoutes(store: Store, records: History) {
  const router = Router()
  router.get('/', async (_req, res) => {
    res.json(await records.list())
  })
  router.get('/:id', async (req, res) => {
    const snapshot = await records.find(req.params.id)
    if (!snapshot) return res.status(404).json({ error: 'Simulation not found.' })
    return res.json(snapshot)
  })
  router.post('/', async (req, res) => {
    const { source, version, save = false } = req.body ?? {}
    if (typeof source !== 'string' || !Number.isSafeInteger(version) || typeof save !== 'boolean')
      return res.status(400).json({ error: 'Expected a source, revision and optional save flag.' })
    const workspace = await store.load()
    if (workspace.version !== version)
      return res.status(409).json({ error: 'Workspace changed. Reload before running a simulation.' })
    if (!workspace.resources.some(r => r.name === source))
      return res.status(404).json({ error: 'Resource not found.' })
    const report = analyze(workspace.resources, source)
    if (!save) return res.json(report)
    const snapshot = { id: randomUUID(), createdAt: new Date().toISOString(), workspace, report }
    await records.insert(snapshot)
    return res.status(201).json(snapshot)
  })
  return router
}
