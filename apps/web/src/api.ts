import { validate, type Workspace } from '../../../packages/contracts/workspace.ts'

export async function workspace(next?: Workspace): Promise<Workspace> {
  const response = await fetch('/api/v1/workspace', {
    signal: AbortSignal.timeout(8000),
    ...(next && {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validate(next))
    })
  }).catch(() => { throw Error('Cannot reach the API. Check the server and reload.') })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) throw Error(result?.error ?? 'API unavailable. Check the server and reload.')
  return validate(result)
}
