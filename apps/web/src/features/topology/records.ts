import type { Resource } from './layout.ts'

export function upsert(resources: Resource[], record: Resource, original?: Resource): Resource[] {
  if (!original) return [...resources, record]
  const rename = (name: string) => name === original.name ? record.name : name
  return resources.map(resource => {
    if (resource === original) return record
    if (!resource.needs.includes(original.name)) return resource
    return {
      ...resource, needs: resource.needs.map(rename),
      ...(resource.optional && { optional: resource.optional.map(rename) })
    }
  })
}

export type Link = { source: Resource, original?: string, target: string, optional: boolean }

export function changeLink(resources: Resource[], { source, original, target, optional }: Link): Resource[] {
  if (!resources.includes(source) || (original && !source.needs.includes(original)))
    throw Error('This dependency has changed. Reload the map.')
  if (!target && !original) throw Error('Choose a target resource.')
  if (target && (target === source.name || !resources.some(r => r.name === target)))
    throw Error('Choose another resource.')
  if (target !== original && source.needs.includes(target))
    throw Error(source.name + ' already depends on ' + target + '.')
  const needs = original ? source.needs.map(n => n === original ? target : n).filter(Boolean)
    : [...source.needs, target]
  const soft = (source.optional ?? []).filter(n => n !== original)
  if (target && optional) soft.push(target)
  return upsert(resources, { ...source, needs, optional: soft }, source)
}
