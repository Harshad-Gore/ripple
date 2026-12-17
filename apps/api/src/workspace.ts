import mongoose from 'mongoose'
import type { Workspace } from '../../../packages/contracts/workspace.ts'

const schema = new mongoose.Schema({
  _id: String,
  version: { type: Number, required: true },
  resources: { type: [mongoose.Schema.Types.Mixed], required: true }
}, { versionKey: false, bufferCommands: false })
const MapModel = mongoose.model('Workspace', schema)

export interface Store {
  load(): Promise<Workspace>
  save(data: Workspace): Promise<boolean>
}

export const store: Store = {
  async load() {
    const result = await MapModel.findById('default').lean()
    return result ? { version: result.version, resources: result.resources } : { version: 0, resources: [] }
  },
  async save({ version, resources }) {
    try {
      const result = await MapModel.updateOne(
        { _id: 'default', version },
        { $set: { resources }, $inc: { version: 1 } },
        { upsert: version === 0 }
      )
      return Boolean(result.modifiedCount || result.upsertedCount)
    } catch (error) {
      if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) return false
      throw error
    }
  }
}
