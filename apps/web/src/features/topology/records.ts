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
