export const kinds = ['App', 'API', 'Service', 'Database', 'Cache', 'Queue'] as const

export const environments = ['Production', 'Staging', 'Development'] as const
export const priorities = ['Critical', 'High', 'Standard', 'Low'] as const

export type Resource = {
  id?: string
  environment?: typeof environments[number]
  criticality?: typeof priorities[number]
  optional?: string[]
  technology?: string
  description?: string
  repository?: string
  tags?: string[]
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

  const ids = new Set<string>()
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
    const record: Resource = { name: item.name, owner: item.owner.trim(), kind: item.kind, needs: item.needs }
    if (item.id !== undefined) {
      if (typeof item.id !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(item.id) || ids.has(item.id))
        throw Error('Invalid or duplicate resource ID.')
      ids.add(item.id)
      record.id = item.id
    }
    if (item.environment !== undefined) {
      if (!environments.includes(item.environment)) throw Error('Unknown environment.')
      record.environment = item.environment
    }
    if (item.criticality !== undefined) {
      if (!priorities.includes(item.criticality)) throw Error('Unknown criticality.')
      record.criticality = item.criticality
    }
    if (item.optional !== undefined) {
      if (!Array.isArray(item.optional) || new Set(item.optional).size !== item.optional.length ||
          item.optional.some(name => !item.needs.includes(name))) throw Error('Optional links must be distinct dependencies.')
      record.optional = item.optional
    }
    for (const key of ['technology', 'description', 'repository'] as const) {
      const value = item[key]
      if (value === undefined) continue
      if (typeof value !== 'string' || value.length > (key === 'technology' ? 80 : 500)) throw Error('Invalid ' + key)
      if (key === 'repository' && value && (!URL.canParse(value) || !/^https?:\/\//i.test(value)))
        throw Error('Enter an HTTP or HTTPS repository URL.')
      record[key] = value.trim()
    }
    if (item.tags !== undefined) {
      if (!Array.isArray(item.tags) || item.tags.length > 12 ||
        item.tags.some(t => typeof t !== 'string' || !t.trim() || t.length > 32)) throw Error('Use up to 12 tags of 1-32 characters.')
      record.tags = [...new Set(item.tags.map(t => t.trim()))]
    }
    return record
  })
  for (const item of clean) {
    for (const name of item.needs) {
      if (name === item.name || !clean.some(other => other.name === name))
        throw Error('Dependencies must reference another resource in this workspace.')
    }
  }
  return { version, resources: clean }
}
