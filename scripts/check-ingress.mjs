import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const app = JSON.parse(readFileSync('docs/homelab-app.json', 'utf8'))
const flags = app.composeFiles.flatMap(path => ['-f', path])
const compose = JSON.parse(execFileSync('docker', [
  'compose', '--env-file', '.env.production.example', ...flags, 'config', '--format', 'json',
], { encoding: 'utf8' }))

assert.equal(compose.name, app.composeProject)
assert.deepEqual(Object.values(compose.networks).filter(n => n.external).map(n => n.name), ['homelab-ingress'])
assert.deepEqual(compose.services.gateway.networks.ingress.aliases, [app.upstream.alias])
assert.equal(app.upstream.port, 80)
for (const [key, service] of Object.entries(compose.services)) {
  assert.equal(Object.hasOwn(service.networks, 'ingress'), key === 'gateway')
  assert(!service.ports?.length && !service.privileged && !service.container_name && !service.network_mode)
  assert(service.healthcheck?.test && !service.healthcheck.disable)
}
console.log('HomeLab gateway, private web service and readiness checks verified.')
