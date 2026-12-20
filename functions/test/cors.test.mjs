import test from 'node:test'
import { strict as a } from 'node:assert'
import { ALLOWED_ORIGINS, applyCors, corsOrigin } from '../cors.mjs'

test('allows official domain, www and legacy GitHub Pages', () => {
  a.deepEqual(ALLOWED_ORIGINS, [
    'https://dmlwjd85.github.io',
    'https://bichum.net',
    'https://www.bichum.net',
  ])
  a.equal(corsOrigin('https://bichum.net'), 'https://bichum.net')
  a.equal(corsOrigin('https://www.bichum.net'), 'https://www.bichum.net')
  a.equal(corsOrigin('https://dmlwjd85.github.io'), 'https://dmlwjd85.github.io')
  a.equal(corsOrigin('https://evil.example'), '')
})

test('sets CORS headers only for allowed origins', () => {
  const headers = {}
  const res = { set: (key, value) => { headers[key] = value } }
  a.equal(applyCors({ get: () => 'https://bichum.net' }, res), true)
  a.equal(headers['Access-Control-Allow-Origin'], 'https://bichum.net')
  a.equal(applyCors({ get: () => 'https://evil.example' }, { set() { throw Error('no') } }), false)
})
