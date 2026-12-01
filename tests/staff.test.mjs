import test from 'node:test'
import assert from 'node:assert/strict'
import { branchAvailable, loadStaffCounts, loadStaffMenu, nextOrderAction, setBranchAvailability, timelineStages } from '../src/dashboard/staff/staffHelpers.js'

test('branch availability changes preserve every other branch and use the latest product', async () => {
  const calls = []
  const product = { isActive: true, branches: [{ id: 'a', available: true }, { id: 'b', available: false }, { id: 'c', available: true }] }
  const client = { get: async (path) => { calls.push(path); return { data: product } }, put: async (path, body) => { calls.push({ path, body }); return { data: product } } }
  await setBranchAvailability('p1', 'a', false, client)
  assert.deepEqual(calls, ['menu/products/p1', { path: 'menu/products/p1/branches', body: { unavailableBranchIds: ['b', 'a'] } }])
  await setBranchAvailability('p1', 'b', true, client)
  assert.deepEqual(calls.at(-1).body, { unavailableBranchIds: [] })
  product.isActive = false
  await assert.rejects(setBranchAvailability('p1', 'a', true, client), /disabled for the bakery/)
  product.isActive = true
  await assert.rejects(setBranchAvailability('p1', 'unknown', true, client), /selected branch/)
  await assert.rejects(setBranchAvailability('p1', '', true, client), /Choose a branch/)
})

test('menu includes out-of-stock products across pages and reads branch availability from product details', async () => {
  const calls = []
  const client = {
    list: async (path, params) => { calls.push({ path, params }); return path === 'menu/categories' ? { data: [{ id: 'cat' }] } : { data: [{ id: `p${params.page}`, isActive: true }], pagination: { totalPages: 2 } } },
    get: async (path) => ({ data: { id: path.split('/').at(-1), isActive: true, branches: [{ id: 'a', available: path.endsWith('p1') }] } }),
  }
  const result = await loadStaffMenu('a', client)
  assert.equal(result.products.length, 2)
  assert.equal(branchAvailable(result.products[0], 'a'), true)
  assert.equal(branchAvailable(result.products[1], 'a'), false)
  assert.ok(calls.filter((call) => call.path === 'menu/products').every((call) => call.params.status === 'all' && !('branchId' in call.params)))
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
