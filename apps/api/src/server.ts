import mongoose from 'mongoose'
import { createApp } from './app.ts'

const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/ripple'
if (!/^mongodb(?:\+srv)?:\/\/.+/.test(uri)) throw new Error('Invalid MONGODB_URI')

async function connect() {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 })
  } catch {
    console.warn('MongoDB unavailable. Retrying in 5 seconds.')
    setTimeout(connect, 5000)
  }
}

void connect()
const app = createApp(async () => {
  const { db, readyState } = mongoose.connection
  if (readyState !== 1 || !db) throw new Error('Disconnected')
  await db.command({ ping: 1 }, { timeoutMS: 2000 })
})
app.listen(4000, '127.0.0.1', () => console.log('Ripple API on http://127.0.0.1:4000'))
