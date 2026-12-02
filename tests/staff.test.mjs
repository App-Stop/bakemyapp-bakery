import test from 'node:test'
import assert from 'node:assert/strict'
import { loadStaffCounts, loadStaffStock, nextOrderAction, setStock, timelineStages } from '../src/dashboard/staff/staffHelpers.js'

test('stock changes only name a branch when the person chooses one', async () => {
  const calls = []
  const client = { patch: async (path, body) => { calls.push({ path, body }); return { data: {} } } }
  await setStock('p1', 'a', false, client)
  await setStock('p2', '', true, client)
  assert.deepEqual(calls, [{ path: 'stock/products/p1', body: { inStock: false, branchId: 'a' } }, { path: 'stock/products/p2', body: { inStock: true } }])
})

test('the staff menu reads the branch stock list in one request', async () => {
  const calls = []
  const data = { counts: { all: 2, inStock: 1, outOfStock: 1 }, categories: [{ id: 'cat', name: 'Cakes', count: 2 }], products: [{ id: 'p1', inStock: true }, { id: 'p2', inStock: false }] }
  const client = { list: async (path, params) => { calls.push({ path, params }); return { data } } }
  const own = await loadStaffStock('', client)
  const chosen = await loadStaffStock('b', client)
  assert.deepEqual(calls, [{ path: 'stock', params: {} }, { path: 'stock', params: { branchId: 'b' } }])
  assert.equal(own.products.length, 2)
  assert.equal(chosen.branchId, 'b')
  assert.equal(chosen.counts.outOfStock, 1)
})

test('order counts use server pagination totals and the same branch scope', async () => {
  const calls = []
  const counts = await loadStaffCounts('a', { list: async (path, params) => { calls.push({ path, params }); return { data: { active: 13 }, pagination: { totalItems: params.fulfilment === 'pickup' ? 5 : params.fulfilment === 'delivery' ? 8 : 42 } } } })
  assert.deepEqual(counts, { active: 13, pickup: 5, delivery: 8, completed: 42 })
  assert.ok(calls.every((call) => call.params.branchId === 'a'))
})

test('actions follow the server nextStatuses and pickup skips delivery dispatch', () => {
  assert.equal(nextOrderAction({ nextStatuses: [] }), null)
  assert.deepEqual(nextOrderAction({ fulfilment: 'pickup', nextStatuses: ['cancelled', 'completed'] }), { status: 'completed', label: 'Mark as Collected' })
  assert.equal(nextOrderAction({ nextStatuses: ['ready', 'cancelled'] }).status, 'ready')
  assert.ok(!timelineStages({ fulfilment: 'pickup', status: 'ready' }).some((stage) => stage.status === 'out_for_delivery'))
  assert.ok(timelineStages({ fulfilment: 'delivery', status: 'completed' }).every((stage) => stage.icon === '49fd7'))
})
