import { useEffect, useRef, useState } from 'react'
import { useTenant } from '../../lib/TenantContext'
import { can, tenant } from '../../lib/tenant'
import { useRemote } from '../../lib/useRemote'
import { ErrorMessage, Field, primaryClass } from '../shared/ApiUI'
import { CatalogModal, CatalogPagination } from '../shared/CatalogUI'
import { Skeleton } from '../shared/Skeleton'
import { OrderStatusDialog } from '../orders/OrderStatusDialog'
import { StaffBranchField, StaffDivider, StaffIcon, StaffToolbar } from './StaffUI'
import { StaffOrderDetail } from './StaffOrderDetail'
import { addressText, loadStaffCounts, nextOrderAction, orderAge, staffMoney, staffStatus } from './staffHelpers'
import { useRiderLocation, riderLocationLabel } from './useRiderLocation'

export function StaffOrders({ branchId, branches, onBranch, rider }) {
  const { user } = useTenant()
  const [tab, setTab] = useState(rider ? 'available' : 'active')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('oldest')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [selection, setSelection] = useState(null)
  const [revision, setRevision] = useState(0)
  const [action, setAction] = useState(null)
  const [busy, setBusy] = useState(false)
  // Deliveries the rider tapped Arrived on this session (the delivery response does not carry arrivedAt).
  const [arrived, setArrived] = useState(() => new Set())
  const locked = useRef(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const scope = user.role === 'branch_staff' ? '' : branchId
  useEffect(() => { const timer = setTimeout(() => { setQuery(search.trim()); setPage(1); setSelection(null) }, 250); return () => clearTimeout(timer) }, [search])
  const params = rider ? { view: tab, page, limit: 10 } : { branchId: scope, status: status || (tab === 'completed' ? 'completed' : 'active'), fulfilment: ['pickup', 'delivery'].includes(tab) ? tab : '', q: query, sort, page, limit: 10 }
  const queryKey = JSON.stringify(params)
  const list = useRemote(async () => ({ ...(await tenant.list(rider ? 'deliveries' : 'orders', params)), queryKey }), [queryKey, rider], { poll: 20000 })
  const counts = useRemote(() => rider ? tenant.get('deliveries/summary').then((result) => result.data) : loadStaffCounts(scope), [rider, scope], { poll: 20000 })
  const locationStatus = useRiderLocation(rider && (counts.data?.mine ?? 0) > 0)
  const rows = list.data?.queryKey === queryKey ? list.data.data : []
  const visibleRows = rider && query ? rows.filter((order) => `${order.number} ${order.customer?.name} ${order.customer?.phone}`.toLowerCase().includes(query.toLowerCase())) : rows
  const id = selection && visibleRows.some((order) => order.id === selection) ? selection : visibleRows[0]?.id
  const refresh = async () => { await Promise.all([list.refresh(), counts.refresh()]); setRevision((value) => value + 1) }
  const changeTab = (value) => { setTab(value); setPage(1); setSelection(null); setStatus(''); setError(null); setNotice('') }
  const transition = async (order, destination, extra = {}) => {
    if (locked.current) return
    locked.current = true; setBusy(true); setError(null); setNotice('')
    try {
      await tenant.post(rider ? `deliveries/${order.id}/${destination}` : `orders/${order.id}/status`, rider ? destination === 'release' ? extra : undefined : { status: destination, ...extra })
      setAction(null)
      if (rider && destination === 'arrived') setArrived((current) => new Set(current).add(order.id))
      setNotice(rider ? destination === 'pickup' ? 'Delivery picked up.' : destination === 'arrived' ? 'The customer has been told you are at the door.' : destination === 'release' ? 'Delivery returned to the available queue.' : 'Delivery completed.' : `Order #${order.number}: ${staffStatus[destination]}.`)
      await refresh()
    } catch (err) {
      if (err.status === 409 || (rider && err.status === 404) || (!rider && err.status === 422 && err.fieldErrors?.status)) {
        setAction(null); setNotice(rider ? 'This delivery changed or another rider took it. The queue has been refreshed.' : 'A colleague changed this order. The latest details have been loaded.'); await refresh()
      } else { setError(err); throw err }
    } finally { locked.current = false; setBusy(false) }
  }
  const choose = (order, destination) => {
    if (rider && destination === 'release') setAction({ order, status: 'release' })
    else if (rider && destination === 'delivered' && order.amountDue > 0) setAction({ order, status: 'cash' })
    else if (!rider && ['accepted', 'cancelled'].includes(destination)) setAction({ order, status: destination })
    else if (!rider && destination === 'completed' && order.paymentMethod === 'cod') setAction({ order, status: 'cash' })
    else transition(order, destination).catch(() => {})
  }
  const renderActions = (order) => {
    if (rider) return tab === 'available' && order.status === 'ready' ? <button className="staff-primary action-out_for_delivery" disabled={busy} onClick={() => choose(order, 'pickup')}>Take Delivery</button> : tab === 'mine' && order.status === 'out_for_delivery' ? <><button className="staff-secondary" disabled={busy || arrived.has(order.id)} onClick={() => choose(order, 'arrived')}>{arrived.has(order.id) ? 'Customer told you arrived' : 'Arrived'}</button><button className="staff-primary action-completed" disabled={busy} onClick={() => choose(order, 'delivered')}>Mark as Delivered</button><button className="staff-secondary" disabled={busy} onClick={() => choose(order, 'release')}>Hand Delivery Back</button></> : null
    const next = can(user, 'orders:manage') ? nextOrderAction(order) : null
    return next && <button className={`staff-primary action-${next.status}`} disabled={busy} onClick={() => choose(order, next.status)}>{busy ? 'Saving…' : next.label}</button>
  }
  const tabs = rider ? [['available', 'Available', counts.data?.available], ['mine', 'My Deliveries', counts.data?.mine], ['done', 'Completed', tab === 'done' ? list.data?.pagination?.totalItems : undefined]] : [['active', 'All Active', counts.data?.active], ['pickup', 'Pickup', counts.data?.pickup], ['delivery', 'Delivery', counts.data?.delivery], ['completed', 'Completed', counts.data?.completed]]
  return <>
    <StaffToolbar tabs={tabs} active={tab} onTab={changeTab} search={search} onSearch={setSearch}>
      <StaffBranchField branches={branches} branchId={branchId} onBranch={onBranch} />
      {!rider && <><label>Status<select aria-label="Staff order status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); setSelection(null) }}><option value="">All {tab === 'completed' ? 'completed' : 'active'} orders</option>{Object.entries(staffStatus).filter(([key]) => tab === 'completed' ? key === 'completed' : !['completed', 'cancelled'].includes(key)).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>Sort<select aria-label="Staff order sort" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1) }}><option value="oldest">Oldest first</option><option value="newest">Newest first</option></select></label></>}
      {rider && <p>Search applies to this page of deliveries.</p>}
      {rider && riderLocationLabel[locationStatus] && <p role="status" aria-label="Location sharing">{riderLocationLabel[locationStatus]}</p>}
      <button className="staff-retry" disabled={busy || list.loading} onClick={refresh}>Refresh {rider ? 'deliveries' : 'orders'}</button>
    </StaffToolbar>
    <ErrorMessage error={error || list.error || counts.error} />
    {(list.error || counts.error) && <button className="staff-retry" onClick={refresh}>Retry {rider ? 'deliveries' : 'orders'}</button>}
    {notice && <p role="status" className="staff-notice">{notice}</p>}
    <div className="staff-orders-split">
      <section className="staff-order-list" aria-label={rider ? 'Delivery queue' : 'Order queue'} aria-busy={list.loading}>
        {!visibleRows.length ? list.loading ? <Skeleton variant="detail" label="Loading orders" /> : <p className="staff-empty">{list.error ? 'Orders could not be loaded.' : 'No orders match these filters.'}</p> : visibleRows.map((order, index) => <div key={order.id}>
          {index > 0 && <StaffDivider />}
          <button className={`staff-order-row staff-state-${order.status} ${id === order.id ? 'is-selected' : ''}`} type="button" aria-pressed={id === order.id} aria-label={`View order #${order.number}`} onClick={() => setSelection(order.id)}>
            <span className="staff-order-top"><span>ORD-{order.number}</span><small>{orderAge(order.placedAt)}</small></span>
            <span className="staff-order-customer"><span>{order.customer?.name || order.address?.recipientName || 'Customer'}</span><span>{staffMoney(order.total, order.currencySymbol)}</span></span>
            <span className="staff-order-bottom"><span className="staff-fulfilment"><StaffIcon file={order.fulfilment === 'pickup' ? 'cf619' : '3f72d'} />{order.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}</span>{order.fulfilment !== 'pickup' && <span className="staff-order-address">{addressText(order)}</span>}{!['completed', 'cancelled'].includes(order.status) && <span className="staff-status">{staffStatus[order.status]}</span>}</span>
          </button>
        </div>)}
        {(list.data?.pagination?.totalPages || 1) > 1 && <CatalogPagination pagination={list.data.pagination} page={page} count={rows.length} noun="orders" onChange={(next) => { setPage(next); setSelection(null) }} disabled={list.loading || busy} />}
      </section>
      {id ? <StaffOrderDetail key={id} id={id} revision={revision} rider={rider} renderActions={renderActions} /> : <section className="staff-order-detail staff-empty">Select an order to view its details.</section>}
    </div>
    {action && (action.status === 'release' ? <ReleaseDialog order={action.order} busy={busy} onClose={() => setAction(null)} onSubmit={(reason) => transition(action.order, 'release', { reason })} /> : action.status === 'cash' ? <CatalogModal title="Confirm cash collection" onClose={() => setAction(null)} busy={busy}><p>Confirm you collected {staffMoney(rider ? action.order.amountDue : action.order.total, action.order.currencySymbol)} for order #{action.order.number}.</p><button className="staff-primary action-completed" disabled={busy} onClick={() => transition(action.order, rider ? 'delivered' : 'completed').catch(() => {})}>Confirm collection</button></CatalogModal> : <OrderStatusDialog action={action} onClose={() => setAction(null)} onSubmit={(extra) => transition(action.order, action.status, extra)} />)}
  </>
}

function ReleaseDialog({ order, busy, onSubmit, onClose }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState(null)
  return <CatalogModal title={`Hand back order #${order.number}`} onClose={onClose} busy={busy}><form className="staff-release" onSubmit={async (event) => { event.preventDefault(); setError(null); try { await onSubmit(reason.trim()) } catch (err) { setError(err) } }}><ErrorMessage error={error} /><Field label="Reason" name="reason" required minLength={3} maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} errors={error?.fieldErrors} /><button className={primaryClass} disabled={busy || reason.trim().length < 3}>Hand delivery back</button></form></CatalogModal>
}
