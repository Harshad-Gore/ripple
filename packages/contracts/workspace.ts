export const kinds = ['App', 'API', 'Service', 'Database', 'Cache', 'Queue'] as const

export type Resource = {
  name: string
  owner: string
  kind: typeof kinds[number]
  needs: string[]
}
export type Workspace = { version: number, resources: Resource[] }

export function validate(input: unknown): Workspace {
  const { version, resources } = (input ?? {}) as Workspace
  if (!Number.isSafeInteger(version) || version < 0 || !Array.isArray(resources) || resources.length > 100)
    throw Error('Expected a revision and up to 100 resources.')

  const names = new Set<string>()
  const clean = resources.map(item => {
    if (!item || typeof item.name !== 'string' || !/^[a-z0-9][a-z0-9 ._-]{0,39}$/i.test(item.name)
      || item.name !== item.name.trim()) throw Error('Use a name of 1–40 letters, numbers, spaces, dots, underscores or hyphens starting with a letter or number.')
    if (names.has(item.name.toLowerCase())) throw Error('Resource names must be unique.')
    names.add(item.name.toLowerCase())
    if (typeof item.owner !== 'string' || !item.owner.trim() || item.owner.length > 60)
      throw Error('Enter an owner of up to 60 characters.')
    if (!kinds.includes(item.kind)) throw Error('Unknown resource type.')
    if (!Array.isArray(item.needs) || new Set(item.needs).size !== item.needs.length)
      throw Error('Expected a list of distinct dependencies.')
    return { name: item.name, owner: item.owner.trim(), kind: item.kind, needs: item.needs }
  })
  for (const item of clean) {
    for (const name of item.needs) {
      if (name === item.name || !clean.some(other => other.name === name))
        throw Error('Dependencies must reference another resource in this workspace.')
    }
  }
  return { version, resources: clean }
}
