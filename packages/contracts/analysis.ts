import type { Workspace } from './workspace.ts'

export type Impact = {
  name: string
  status: 'Unavailable' | 'Degraded'
  distance: number
  path: string[]
}

export type Report = {
  source: string
  impacts: Impact[]
  cycles: string[][]
  isolated: string[]
  dependents: Record<string, number>
}

export type Snapshot = {
  id: string
  createdAt: string
  workspace: Workspace
  report: Report
}

export type Summary = Pick<Snapshot, 'id' | 'createdAt'> & { source: string, count: number }
