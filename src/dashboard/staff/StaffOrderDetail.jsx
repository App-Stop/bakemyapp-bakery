import { useRemote } from '../../lib/useRemote'
import { tenant } from '../../lib/tenant'
import { ErrorMessage } from '../shared/ApiUI'
import { Skeleton } from '../shared/Skeleton'
import { StaffDivider, StaffIcon } from './StaffUI'
import { addressText, staffClock, staffMoney, timelineStages } from './staffHelpers'
import { orderPriceLines, paymentLabel } from '../orders/orderHelpers'

export function StaffOrderDetail({ id, revision, rider, renderActions }) {
  const detail = useRemote(() => tenant.get(`${rider ? 'deliveries' : 'orders'}/${id}`), [id, revision, rider], { poll: 20000 })
  const order = detail.data?.data?.id === id ? detail.data.data : null
  return <section className="staff-order-detail" aria-label="Order details" aria-busy={detail.loading}>
    <ErrorMessage error={detail.error} />
    {detail.error && <button className="staff-retry" onClick={detail.refresh}>Retry order details</button>}
    {!order && detail.loading && <Skeleton variant="detail" label="Loading order details" />}
    {order && !detail.error && <>
      <header><h1>Order #{order.number}</h1><p>Received at {staffClock(order.placedAt)}</p></header>
      <section className="staff-delivery-details"><h2>{order.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'} Details</h2><div><strong>{order.address?.recipientName || order.customer?.name}</strong>{(order.address?.phone || order.customer?.phone) && <a href={`tel:${order.address?.phone || order.customer.phone}`}>{order.address?.phone || order.customer.phone}</a>}<p>{order.fulfilment === 'pickup' ? order.branch?.name : addressText(order)}</p>{order.address?.instructions && <p>Instructions: {order.address.instructions}</p>}{order.notes && <p>Note: {order.notes}</p>}{order.rider && <p>Rider: {order.rider.name}</p>}</div></section>
      <section className="staff-detail-items"><h2>Items</h2><div>{order.items?.map((item, index) => <div className="staff-detail-item" key={item.id || index}><div><span>{item.quantity}x {item.productName}{item.sizeName ? ` · ${item.sizeName}` : ''}</span>{item.lineTotal != null && <span>{staffMoney(item.lineTotal, order.currencySymbol)}</span>}</div>{item.addons?.map((addon, index) => <p className="staff-item-note" key={index}>{typeof addon === 'string' ? addon : <>{addon.setName}: {addon.optionName}{addon.price != null ? ` (+${staffMoney(addon.price, order.currencySymbol)})` : ''}</>}</p>)}{item.note && <p className="staff-item-note">Note: {item.note}</p>}</div>)}</div></section>
      <StaffDivider />
      <section className="staff-totals">
        {order.subtotal != null && orderPriceLines(order).map((line) => <div key={line.label}><span>{line.label}</span><span>{line.amount < 0 ? `−${staffMoney(-line.amount, order.currencySymbol)}` : staffMoney(line.amount, order.currencySymbol)}</span></div>)}
        <div className="staff-grand-total"><strong>Total</strong><strong>{staffMoney(order.total, order.currencySymbol)} ({paymentLabel(order.paymentMethod)})</strong></div>
        {order.walletApplied > 0 && <div><span>Paid from wallet</span><span>−{staffMoney(order.walletApplied, order.currencySymbol)}</span></div>}
        {(rider || (order.paymentMethod === 'cod' && order.amountDue != null)) && <div className="staff-cash-due"><strong>Cash to collect</strong><strong>{staffMoney(order.amountDue, order.currencySymbol)}</strong></div>}
        {order.cancelReason && <p>Cancellation: {order.cancelReason}</p>}
        {order.paymentStatus === 'refund_failed' && <ErrorMessage error="The automatic refund failed. Ask your owner to process the refund." />}
      </section>
      <StaffDivider />
      {!rider && <section className="staff-timeline"><h2>Timeline</h2><ol>{timelineStages(order).map((stage) => <li key={stage.status} className={stage.progress ? 'in-progress' : ''} title={stage.event?.note || undefined}><span className="staff-timeline-dot"><StaffIcon file={stage.icon} /></span><span>{stage.label}</span><small>{stage.text}</small></li>)}</ol></section>}
      <div className="staff-detail-actions">{!detail.loading && renderActions(order)}{order.status === 'completed' && <p className="staff-complete">Complete</p>}{order.status === 'cancelled' && <p className="staff-complete">Cancelled</p>}</div>
    </>}
  </section>
}
