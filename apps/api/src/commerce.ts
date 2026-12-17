import { validate, type Workspace, type Resource } from '../../../packages/contracts/workspace.ts'

const commerce = [
  {
    name: 'Storefront', kind: 'App', owner: 'Web', needs: ['Commerce Gateway'],
    environment: 'Production', criticality: 'High', technology: 'Next.js, React',
    description: 'Serves product pages and submits shopping carts through the commerce gateway.',
    tags: ['web', 'customer-facing']
  },
  {
    name: 'Mobile Shop', kind: 'App', owner: 'Mobile', needs: ['Commerce Gateway'],
    environment: 'Production', criticality: 'High', technology: 'React Native',
    description: 'Lets mobile shoppers browse products, place orders and track purchases.',
    tags: ['mobile', 'ios', 'android']
  },
  {
    name: 'Commerce Gateway', kind: 'API', owner: 'Platform', needs: ['Identity', 'Catalog', 'Checkout'],
    environment: 'Production', criticality: 'Critical', technology: 'Node.js, Express',
    description: 'Routes web and mobile requests to identity, catalog and checkout services.',
    tags: ['gateway', 'rest', 'public']
  },
  {
    name: 'Identity', kind: 'Service', owner: 'Access', needs: ['Accounts DB', 'Session Cache'],
    environment: 'Production', criticality: 'Critical', technology: 'Java, Spring Security',
    description: 'Validates credentials and resolves active sessions for signed-in customers.',
    tags: ['authentication', 'sessions']
  },
  {
    name: 'Catalog', kind: 'Service', owner: 'Discovery', needs: ['Product DB', 'Catalog Cache'],
    environment: 'Production', criticality: 'High', technology: 'Node.js, Fastify',
    description: 'Looks up product details and prices and caches frequently viewed listings.',
    tags: ['products', 'pricing', 'read-heavy']
  },
  {
    name: 'Checkout', kind: 'Service', owner: 'Commerce', needs: ['Inventory', 'Payments', 'Orders DB', 'Order Events'],
    environment: 'Production', criticality: 'Critical', technology: 'Java, Spring Boot',
    description: 'Reserves stock, authorizes payment, stores the order and publishes its confirmation.',
    tags: ['orders', 'transactions']
  },
  {
    name: 'Inventory', kind: 'Service', owner: 'Fulfillment', needs: ['Product DB'],
    environment: 'Production', criticality: 'Critical', technology: 'Go, gRPC',
    description: 'Reserves available units during checkout to prevent overselling.',
    tags: ['stock', 'reservations']
  },
  {
    name: 'Payments', kind: 'Service', owner: 'Billing', needs: ['Bank API', 'Ledger DB'],
    environment: 'Production', criticality: 'Critical', technology: 'Kotlin, Spring Boot',
    description: 'Authorizes charges with the bank and records each payment attempt in the ledger.',
    tags: ['payments', 'idempotency']
  },
  {
    name: 'Receipt Worker', kind: 'Service', owner: 'Messaging', needs: ['Order Events', 'Email API'],
    environment: 'Production', criticality: 'Standard', technology: 'Python, aio-pika',
    description: 'Consumes confirmed orders and sends receipts. Failed deliveries are retried asynchronously.',
    tags: ['receipts', 'async', 'retries']
  },
  {
    name: 'Order Events', kind: 'Queue', owner: 'Platform', needs: [],
    environment: 'Production', criticality: 'High', technology: 'RabbitMQ',
    description: 'Buffers order confirmations for the receipt worker during traffic spikes.',
    tags: ['messaging', 'amqp']
  },
  {
    name: 'Session Cache', kind: 'Cache', owner: 'Access', needs: [],
    environment: 'Production', criticality: 'High', technology: 'Redis',
    description: 'Stores short-lived session keys and expires inactive sign-ins.',
    tags: ['sessions', 'ttl']
  },
  {
    name: 'Catalog Cache', kind: 'Cache', owner: 'Discovery', needs: [],
    environment: 'Production', criticality: 'Standard', technology: 'Redis',
    description: 'Stores popular product pages by SKU to reduce repeated database reads.',
    tags: ['products', 'cache']
  },
  {
    name: 'Accounts DB', kind: 'Database', owner: 'Access', needs: [],
    environment: 'Production', criticality: 'Critical', technology: 'PostgreSQL',
    description: 'Stores customer profiles, account status and password hashes.',
    tags: ['accounts', 'pii']
  },
  {
    name: 'Product DB', kind: 'Database', owner: 'Discovery', needs: [],
    environment: 'Production', criticality: 'Critical', technology: 'PostgreSQL',
    description: 'Holds product descriptions, prices and stock counts shared by catalog and inventory.',
    tags: ['products', 'stock', 'relational']
  },
  {
    name: 'Orders DB', kind: 'Database', owner: 'Commerce', needs: [],
    environment: 'Production', criticality: 'Critical', technology: 'MongoDB',
    description: 'Stores order documents with line items, shipping details and fulfillment status.',
    tags: ['orders', 'documents']
  },
  {
    name: 'Ledger DB', kind: 'Database', owner: 'Billing', needs: [],
    environment: 'Production', criticality: 'Critical', technology: 'PostgreSQL',
    description: 'Keeps an append-only record of charges, refunds and settlement references.',
    tags: ['ledger', 'audit']
  },
  {
    name: 'Bank API', kind: 'API', owner: 'Billing', needs: [],
    environment: 'Production', criticality: 'Critical', technology: 'HTTPS, REST',
    description: 'External payment processor for card authorizations and refunds.',
    tags: ['external', 'banking']
  },
  {
    name: 'Email API', kind: 'API', owner: 'Messaging', needs: [],
    environment: 'Production', criticality: 'Standard', technology: 'Amazon SES',
    description: 'Delivers transactional receipts to customer email addresses.',
    tags: ['external', 'email']
  },
  {
    name: 'Checkout Preview', kind: 'API', owner: 'Commerce', needs: ['Payment Sandbox', 'Trace Collector'], optional: ['Trace Collector'],
    environment: 'Staging', criticality: 'Standard', technology: 'Node.js, Express',
    description: 'Runs release checks against a payment sandbox. Tracing can fail without blocking checkout.',
    tags: ['release', 'smoke-tests']
  },
  {
    name: 'Payment Sandbox', kind: 'API', owner: 'Billing', needs: [],
    environment: 'Staging', criticality: 'Standard', technology: 'WireMock',
    description: 'Simulates approvals, declines and timeout responses using synthetic cards.',
    tags: ['payments', 'testing']
  },
  {
    name: 'Trace Collector', kind: 'Service', owner: 'Platform', needs: [],
    environment: 'Staging', criticality: 'Low', technology: 'OpenTelemetry Collector',
    description: 'Collects staging traces to diagnose slow checkout requests before deployment.',
    tags: ['observability', 'tracing']
  },
  {
    name: 'Catalog Playground', kind: 'App', owner: 'Web', needs: ['Catalog Dev API'],
    environment: 'Development', criticality: 'Low', technology: 'React, Vite',
    description: 'Previews search and product cards against a development API.',
    tags: ['frontend', 'preview']
  },
  {
    name: 'Catalog Dev API', kind: 'API', owner: 'Discovery', needs: ['Fixture DB'],
    environment: 'Development', criticality: 'Low', technology: 'Node.js, Fastify',
    description: 'Serves local search results and product details from synthetic fixtures.',
    tags: ['products', 'development']
  },
  {
    name: 'Fixture DB', kind: 'Database', owner: 'Discovery', needs: [],
    environment: 'Development', criticality: 'Low', technology: 'MongoDB',
    description: 'Stores disposable product records for local development and integration tests.',
    tags: ['fixtures', 'testing']
  }
] satisfies Resource[]

export function seedWorkspace(current: Workspace): Workspace {
  const names = new Map(current.resources.map(r => [r.name.toLowerCase(), r.name]))
  const resolve = (name: string) => names.get(name.toLowerCase()) ?? name
  const resources = current.resources.map(item => {
    const sample = commerce.find(r => r.name === item.name && r.kind === item.kind && r.owner === item.owner)
    if (!sample || (item.environment && item.environment !== sample.environment)) return item
    return {
      ...item,
      environment: item.environment ?? sample.environment,
      criticality: item.criticality ?? sample.criticality,
      technology: item.technology || sample.technology,
      description: item.description || sample.description,
      tags: item.tags?.length ? item.tags : sample.tags
    }
  })
  for (const item of commerce) {
    if (names.has(item.name.toLowerCase())) continue
    resources.push({
      ...item, needs: item.needs.map(resolve),
      ...(item.optional && { optional: item.optional.map(resolve) })
    })
  }
  return validate({ version: current.version, resources })
}
