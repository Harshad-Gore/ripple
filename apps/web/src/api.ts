import { validate, type Workspace } from '../../../packages/contracts/workspace.ts'
import type { Report, Snapshot, Summary } from '../../../packages/contracts/analysis.ts'

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch('/api/v1/' + path, {
    method, signal: AbortSignal.timeout(8000), cache: 'no-store',
    ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } as RequestInit)
  }).catch(() => { throw Error('Cannot reach the API. Check the server and reload.') })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) throw Error(result?.error ?? 'API unavailable. Check the server and reload.')
  return result
}

export async function workspace(next?: Workspace): Promise<Workspace> {
  return validate(await request('workspace', next ? 'PUT' : 'GET', next && validate(next)))
}

export const preview = (source: string, version: number) =>
  request<Report>('simulations', 'POST', { source, version })
export const archive = (source: string, version: number) =>
  request<Snapshot>('simulations', 'POST', { source, version, save: true })
export const recent = () => request<Summary[]>('simulations')
export const retrieve = (id: string) => request<Snapshot>('simulations/' + id)
