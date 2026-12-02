import { money, tenant } from '../../lib/tenant.js'

export const staffMoney = (amount, symbol) => money(amount, symbol).replace(/^([$£€]) /, '$1')
export const staffClock = (value) => value ? new Date(value).toLocaleTimeString('en-US', { timeZone: 'Asia/Karachi', hour: 'numeric', minute: '2-digit' }) : '—'
export const addressText = (order) => order.address ? [order.address.addressLine1, order.address.addressLine2, order.address.area, order.address.city].filter(Boolean).join(', ') : [order.area, order.city].filter(Boolean).join(', ')
export const staffStatus = { placed: 'New', accepted: 'Accepted', preparing: 'Preparing', ready: 'Ready', out_for_delivery: 'Dispatched', completed: 'Completed', cancelled: 'Cancelled' }

export function orderAge(value, now = Date.now()) {
  if (!value) return '—'
  const minutes = Math.max(0, Math.floor((now - new Date(value).getTime()) / 60000))
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`
  if (minutes < 2880) return '1 day ago'
  return new Date(value).toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi' })
}

export async function loadStaffCounts(branchId, client = tenant) {
  const scope = branchId ? { branchId } : {}
  const [summary, pickup, delivery, completed] = await Promise.all([
    client.list('orders/summary', scope),
    client.list('orders', { ...scope, status: 'active', fulfilment: 'pickup', page: 1, limit: 1 }),
    client.list('orders', { ...scope, status: 'active', fulfilment: 'delivery', page: 1, limit: 1 }),
    client.list('orders', { ...scope, status: 'completed', page: 1, limit: 1 }),
  ])
  return { active: summary.data.active, pickup: pickup.pagination?.totalItems, delivery: delivery.pagination?.totalItems, completed: completed.pagination?.totalItems }
}

/**
 * The branch's menu with In Stock switches (`GET /stock`): counts for the tabs, category chips and every product,
 * in stock or sold out. Owners and managers name the branch; branch staff always get their own (no branchId).
 */
export async function loadStaffStock(branchId, client = tenant) {
  const result = await client.list('stock', branchId ? { branchId } : {})
  return { ...result.data, branchId }
}

/** Sells a product out at one branch, or back in (`PATCH /stock/products/:id`). Other branches are untouched. */
export function setStock(productId, branchId, inStock, client = tenant) {
  return client.patch(`stock/products/${productId}`, { inStock, ...(branchId ? { branchId } : {}) })
}

export function nextOrderAction(order) {
  const status = order.nextStatuses?.find((status) => status !== 'cancelled')
  if (!status) return null
  return { status, label: { accepted: 'Accept Order', preparing: 'Start Preparing', ready: 'Mark as Ready', out_for_delivery: 'Dispatch Order', completed: order.fulfilment === 'pickup' ? 'Mark as Collected' : 'Mark as Delivered' }[status] }
}

export function timelineStages(order) {
  const stages = [['placed', 'Received'], ['preparing', 'Preparing'], ['ready', 'Ready'], ...(order.fulfilment === 'pickup' ? [] : [['out_for_delivery', 'Dispatch']]), ['completed', order.fulfilment === 'pickup' ? 'Collected' : 'Delivered']]
  if (order.status === 'accepted' || order.events?.some((event) => event.to === 'accepted')) stages.splice(1, 0, ['accepted', 'Accepted'])
  if (order.status === 'cancelled') stages.push(['cancelled', 'Cancelled'])
  const current = stages.findIndex(([status]) => status === order.status)
  return stages.map(([status, label], index) => {
    const event = order.events?.findLast((item) => item.to === status)
    const progress = status === order.status && ['accepted', 'preparing'].includes(status)
    let icon = '05f95'
    if (order.status === 'completed') icon = '49fd7'
    else if (index === 0 && (event || current >= 0)) icon = '49fd7'
    else if (progress) icon = '3f3c2'
    else if (event || (index < current && order.status !== 'cancelled')) icon = status === 'ready' ? '0f62e' : status === 'out_for_delivery' ? '163c1' : 'e0c11'
    else if (index === current + 1 && order.status === 'ready') icon = 'a9654'
    else if (index === current + 1 && order.status === 'out_for_delivery') icon = 'b4a5f'
    return { status, label, icon, event, progress, text: progress ? 'In Progress' : event ? staffClock(event.at) : 'Pending' }
  })
}
