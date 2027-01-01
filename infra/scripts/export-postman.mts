import { readFileSync, writeFileSync } from 'node:fs'

interface Operation {
  description?: string
  summary?: string
  security?: unknown[]
  requestBody?: unknown
}
interface Spec {
  info: { title: string }
  paths: Record<string, Record<string, Operation>>
}

const root = new URL('../../packages/contracts/', import.meta.url)
const spec: Spec = JSON.parse(readFileSync(new URL('openapi.json', root), 'utf8'))
const item = []
for (const [path, operations] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(operations)) {
    if (!['get','post','put','patch','delete'].includes(method)) continue
    const raw = ['/v1/ai/complete', '/v1/ai/stream'].includes(path) ? '{"prompt": "Hello"}' : '{}'
    const request = {
      method: method.toUpperCase(),
      url: '{{baseUrl}}' + path.replace(/\{(\w+)\}/g, '{{$1}}'),
      description: op.description ?? op.summary ?? '',
      ...(op.security?.length ? { header: [{key:'X-API-Key', value:'{{apiKey}}'}] } : {}),
      ...('requestBody' in op ? { body: { mode:'raw', raw, options:{raw:{language:'json'}} } } : {})
    }
    item.push({ name: request.method + ' ' + path, request })
  }
}
const collection = {
  info: { name: spec.info.title, schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
  variable: [{key:'baseUrl',value:'http://localhost:8000'}, {key:'apiKey',value:''}],
  item
}
writeFileSync(new URL('nexus.postman_collection.json',root), JSON.stringify(collection,null,2)+'\n')
console.log('Exported ' + item.length + ' requests')
