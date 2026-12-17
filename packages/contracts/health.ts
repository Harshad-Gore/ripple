export type Health = { status: 'ready' | 'unavailable' }

export async function readiness(ping: () => Promise<unknown>): Promise<Health> {
  try {
    await ping()
    return { status: 'ready' }
  } catch {
    return { status: 'unavailable' }
  }
}
