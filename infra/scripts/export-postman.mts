import { readFileSync, writeFileSync } from 'node:fs';

type Operation = { description?: string; summary?: string; security?: unknown[]; requestBody?: unknown };
type Contract = { info: { title: string }; paths: Record<string, Record<string, Operation>> };
const root = new URL('../../packages/contracts/', import.meta.url);
const spec: Contract = JSON.parse(readFileSync(new URL('openapi.json', root), 'utf8'));
const methods = new Set(['get', 'post', 'put', 'patch', 'delete']);
const item = Object.entries(spec.paths).flatMap(([path, operations]) =>
  Object.entries(operations).filter(([verb]) => methods.has(verb)).map(([verb, op]) => {
    const method = verb.toUpperCase();
    const example = ['/v1/ai/complete', '/v1/ai/stream'].includes(path) ? '{"prompt": "Hello"}' : '{}';
    return {
      name: method + ' ' + path,
      request: {
        method,
        url: '{{baseUrl}}' + path.replace(/\{(\w+)\}/g, '{{$1}}'),
        description: op.description ?? op.summary ?? '',
        ...(op.security?.length ? { header: [{ key: 'X-API-Key', value: '{{apiKey}}' }] } : {}),
        ...('requestBody' in op ? { body: { mode: 'raw', raw: example, options: { raw: { language: 'json' } } } } : {}),
      },
    };
  })
);
const collection = {
  info: { name: spec.info.title, schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
  variable: [{ key: 'baseUrl', value: 'http://localhost:8000' }, { key: 'apiKey', value: '' }],
  item,
};
writeFileSync(new URL('nexus.postman_collection.json', root), JSON.stringify(collection, null, 2) + '\n');
console.log('Exported', item.length, 'requests');
