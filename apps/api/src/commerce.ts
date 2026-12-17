import { validate, type Workspace, type Resource } from '../../../packages/contracts/workspace.ts'

const commerce: Resource[] = [
  { name: 'Storefront', kind: 'App', owner: 'Web', needs: ['Commerce Gateway'] },
  { name: 'Mobile Shop', kind: 'App', owner: 'Mobile', needs: ['Commerce Gateway'] },
  { name: 'Commerce Gateway', kind: 'API', owner: 'Platform', needs: ['Identity', 'Catalog', 'Checkout'] },
  { name: 'Identity', kind: 'Service', owner: 'Access', needs: ['Accounts DB', 'Session Cache'] },
  { name: 'Catalog', kind: 'Service', owner: 'Discovery', needs: ['Product DB', 'Catalog Cache'] },
  { name: 'Checkout', kind: 'Service', owner: 'Commerce', needs: ['Inventory', 'Payments', 'Orders DB', 'Order Events'] },
  { name: 'Inventory', kind: 'Service', owner: 'Fulfillment', needs: ['Product DB'] },
  { name: 'Payments', kind: 'Service', owner: 'Billing', needs: ['Bank API', 'Ledger DB'] },
  { name: 'Receipt Worker', kind: 'Service', owner: 'Messaging', needs: ['Order Events', 'Email API'] },
  { name: 'Order Events', kind: 'Queue', owner: 'Platform', needs: [] },
  { name: 'Session Cache', kind: 'Cache', owner: 'Access', needs: [] },
  { name: 'Catalog Cache', kind: 'Cache', owner: 'Discovery', needs: [] },
  { name: 'Accounts DB', kind: 'Database', owner: 'Access', needs: [] },
  { name: 'Product DB', kind: 'Database', owner: 'Discovery', needs: [] },
  { name: 'Orders DB', kind: 'Database', owner: 'Commerce', needs: [] },
  { name: 'Ledger DB', kind: 'Database', owner: 'Billing', needs: [] },
  { name: 'Bank API', kind: 'API', owner: 'Billing', needs: [] },
  { name: 'Email API', kind: 'API', owner: 'Messaging', needs: [] }
]

export function seedWorkspace(current: Workspace): Workspace {
  const names = new Map(current.resources.map(r => [r.name.toLowerCase(), r.name]))
  const additions = commerce.filter(r => !names.has(r.name.toLowerCase())).map(r => ({
    ...r, needs: r.needs.map(name => names.get(name.toLowerCase()) ?? name)
  }))
  return validate({ version: current.version, resources: [...current.resources, ...additions] })
}
