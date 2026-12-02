import { useEffect, useState } from 'react'
import { useTenant } from '../../lib/TenantContext'
import { can, tenant } from '../../lib/tenant'
import { useRemote } from '../../lib/useRemote'
import { ErrorMessage } from '../shared/ApiUI'
import { Skeleton } from '../shared/Skeleton'
import { StaffIcon } from './StaffUI'
import { StaffOrders } from './StaffOrders'
import { StaffMenu } from './StaffMenu'
import './staff.css'

function StaffClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(timer) }, [])
  return <div className="staff-clock"><strong>{now.toLocaleTimeString('en-US', { timeZone: 'Asia/Karachi', hour: 'numeric', minute: '2-digit' })}</strong><span>{now.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
}

export function StaffPortal() {
  const { user, logout } = useTenant()
  const rider = user.role === 'rider'
  const ordersAllowed = rider ? can(user, 'deliveries:manage') : can(user, 'orders:view')
  // The stock screen is for everyone who runs orders (owner, manager, branch staff); riders do not have it.
  const menuAllowed = !rider && can(user, 'orders:manage')
  const [screen, setScreen] = useState(() => window.location.pathname.startsWith('/staff/menu') && menuAllowed ? 'menu' : ordersAllowed ? 'orders' : menuAllowed ? 'menu' : '')
  const [selectedBranch, setSelectedBranch] = useState('')
  const assignedBranch = user.branchId || user.branch?.id || ''
  const lookupBranches = !assignedBranch && !rider && can(user, 'branches:view')
  const branches = useRemote(() => lookupBranches ? tenant.list('branches', { status: 'active' }) : Promise.resolve(null), [lookupBranches, user.id])
  const branchId = assignedBranch || selectedBranch || branches.data?.data?.[0]?.id || ''
  const navigate = (next) => {
    window.history.pushState({}, '', next === 'menu' ? '/staff/menu' : '/staff')
    setScreen(next)
  }
  useEffect(() => {
    const changed = () => setScreen(window.location.pathname.startsWith('/staff/menu') && menuAllowed ? 'menu' : ordersAllowed ? 'orders' : menuAllowed ? 'menu' : '')
    window.addEventListener('popstate', changed)
    return () => window.removeEventListener('popstate', changed)
  }, [menuAllowed, ordersAllowed])
  useEffect(() => {
    const previous = document.title
    document.title = 'Bake My App — Staff Portal'
    return () => { document.title = previous }
  }, [])
  const scope = { branchId, branches: branches.data?.data || [], onBranch: setSelectedBranch }
  return <div className="staff-portal brand-scope" data-portal="staff">
    <header className="staff-header"><div className="staff-logo"><img src="/figma/staff/be31a.svg" alt="Bake My App" /></div><nav aria-label="Staff navigation">
      {ordersAllowed && <button type="button" aria-current={screen === 'orders' ? 'page' : undefined} onClick={() => navigate('orders')}><StaffIcon file={screen === 'orders' ? '54fdd' : '9daea'} />{rider ? 'Deliveries' : 'Orders'}</button>}
      {menuAllowed && <button type="button" aria-current={screen === 'menu' ? 'page' : undefined} onClick={() => navigate('menu')}><StaffIcon file={screen === 'menu' ? '24722' : '4b588'} />Menu</button>}
    </nav><div className="staff-header-end"><StaffClock /><button type="button" onClick={logout} aria-label="Sign out" title={`Sign out ${user.name || ''}`}><StaffIcon file="57726" /></button></div></header>
    <main className="staff-main"><ErrorMessage error={branches.error} />
      {lookupBranches && branches.loading && !branches.data ? <Skeleton variant="detail" label="Loading your branches" /> : branches.error ? <button className="staff-retry" onClick={branches.refresh}>Retry branches</button> : screen === 'menu' ? <StaffMenu key={branchId} {...scope} /> : screen === 'orders' ? <StaffOrders key={branchId} {...scope} rider={rider} /> : <section className="staff-empty">This account has no staff portal permissions. Ask your administrator for access.</section>}
    </main>
  </div>
}
