import { useState } from 'react'
import type { Report, Snapshot, Summary } from '../../../../../packages/contracts/analysis.ts'
import { preview, archive, recent, retrieve } from '../../api.ts'

export function useSimulation() {
  const [report, display] = useState<Report>()
  const [snapshot, restore] = useState<Snapshot>()
  const [records, list] = useState<Summary[]>()
  const [busy, wait] = useState(false)
  const [error, warn] = useState('')

  function reset() {
    display(undefined)
    restore(undefined)
    list(undefined)
    warn('')
  }

  async function run(action: () => Promise<void>) {
    if (busy) return
    wait(true)
    warn('')
    try {
      await action()
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }

  return {
    report: snapshot?.report ?? report, snapshot, records, busy, error, reset,
    simulate: (source: string, version: number) => run(async () => display(await preview(source, version))),
    save: (version: number) => run(async () => restore(await archive(report!.source, version))),
    history: () => run(async () => {
      const items = await recent()
      reset()
      list(items)
    }),
    open: (id: string) => run(async () => {
      const item = await retrieve(id)
      reset()
      restore(item)
    })
  }
}
