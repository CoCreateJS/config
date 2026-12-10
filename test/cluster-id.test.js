import assert from 'node:assert/strict'
import test from 'node:test'
import { queryForServer } from '../src/core.js'

test('configuration scopes use server.clusterId and omit cluster scope standalone', async () => {
    const records = [
        { _id: 'default', enabled: true, type: 'example', config: { value: 'default' } },
        { _id: 'cluster', enabled: true, type: 'example', cluster: 'cluster-1', config: { value: 'cluster' } }
    ]
    const db = { execute: async request => ({ object: records.filter(record => record.type === request.filter.query.type) }) }
    const clustered = await queryForServer('example', { db, organizationId: 'org', clusterId: 'cluster-1' })
    const standalone = await queryForServer('example', { db, organizationId: 'org' })
    assert.deepEqual(clustered, { value: 'cluster' })
    assert.deepEqual(standalone, { value: 'default' })
})
