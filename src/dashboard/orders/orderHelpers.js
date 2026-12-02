export const statusLabels = { placed: 'New', accepted: 'Accepted', preparing: 'Preparing', ready: 'Ready', out_for_delivery: 'En Route', completed: 'Completed', cancelled: 'Cancelled' }
export const actionLabel = (status, order) => ({ accepted: 'Accept order', preparing: 'Start preparing', ready: 'Mark as ready', out_for_delivery: 'Dispatch', completed: order.paymentMethod === 'cod' ? (order.fulfilment === 'delivery' ? 'Delivered and paid' : 'Collected and paid') : order.fulfilment === 'delivery' ? 'Delivered' : 'Collected', cancelled: 'Cancel order' })[status] || status
export const paymentLabel = (method) => ({ cod: 'Cash', card: 'Card', wallet: 'Wallet' })[method] || method || '—'

/**
 * The order's price parts in the order the customer saw them:
 * total = subtotal - discount + deliveryFee + delivery option fee + tax (unless prices include it) + tip.
 * Optional parts (discount, promo, option fee, tip, wallet) only appear when present.
 */
export function orderPriceLines(order) {
  const lines = [['Subtotal', order.subtotal]]
  if (order.discount > 0) lines.push([order.promoCode ? `Discount (promo ${order.promoCode})` : 'Discount', -order.discount])
  if (order.deliveryFee != null && (order.fulfilment !== 'pickup' || order.deliveryFee > 0)) lines.push(['Delivery fee', order.deliveryFee])
  if (order.deliveryOption?.name && order.deliveryOption.extraFee > 0) lines.push([`${order.deliveryOption.name} delivery`, order.deliveryOption.extraFee])
  if (order.tax != null && (order.tax > 0 || order.taxRate > 0)) lines.push([`${order.taxLabel || 'Tax'}${order.taxRate ? ` (${order.taxRate}%)` : ''}${order.taxIncluded ? ', included in prices' : ''}`, order.tax, order.taxIncluded])
  if (order.tip > 0) lines.push(['Tip', order.tip])
  return lines.map(([label, amount, informational = false]) => ({ label, amount, informational }))
}
