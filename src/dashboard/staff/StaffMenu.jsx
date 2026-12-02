import { useRef, useState } from 'react'
import { useTenant } from '../../lib/TenantContext'
import { can } from '../../lib/tenant'
import { useRemote } from '../../lib/useRemote'
import { ErrorMessage } from '../shared/ApiUI'
import { Skeleton } from '../shared/Skeleton'
import { DesignIcon } from '../shared/CatalogUI'
import { categoryIcon } from '../menu/categoryIcons'
import { StaffBranchField, StaffIcon, StaffToolbar } from './StaffUI'
import { loadStaffStock, setStock, staffMoney } from './staffHelpers'

const categoryFiles = { croissant: '7904c', donut: '9055f', coffee: 'cfcfe', bread: '92467', cake: '3e426' }

/**
 * The staff tablet's Menu tab (guide §10b): the branch's menu from `GET /stock` with an In Stock switch per item.
 * Selling out only affects this branch; branch staff are limited to their own branch by the server.
 */
export function StaffMenu({ branchId, branches, onBranch }) {
  const { user, branding } = useTenant()
  const [categoryId, setCategoryId] = useState('')
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState('all')
  const [busyId, setBusyId] = useState(null)
  const lock = useRef(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const ownBranch = user.role === 'branch_staff'
  const ready = ownBranch || !!branchId
  const menu = useRemote(() => ready ? loadStaffStock(ownBranch ? '' : branchId) : Promise.resolve(null), [branchId, ready, ownBranch], { poll: 30000 })
  const categories = menu.data?.categories || []
  const products = menu.data?.products || []
  const counts = menu.data?.counts
  const active = categories.find((category) => category.id === categoryId) || categories[0]
  const query = search.trim().toLowerCase()
  const filtered = products.filter((product) => product.category?.id === active?.id && (!query || product.name.toLowerCase().includes(query) || (product.description || '').toLowerCase().includes(query)) && (tab === 'all' || (tab === 'stock' ? product.inStock : !product.inStock)))
  const editable = can(user, 'orders:manage')
  const toggle = async (product) => {
    if (lock.current) return
    lock.current = true; setBusyId(product.id); setError(null); setNotice('')
    try {
      await setStock(product.id, ownBranch ? '' : branchId, !product.inStock)
      setNotice(`${product.name} is now ${product.inStock ? 'out of stock' : 'in stock'} at this branch.`)
      await menu.refresh()
    } catch (err) { setError(err) } finally { lock.current = false; setBusyId(null) }
  }
  const iconOf = (category) => categoryIcon(category, user.tenant?.id || user.id)
  const activeIcon = active ? iconOf(active) : null
  return <>
    <StaffToolbar menu tabs={[['all', 'All', counts?.all], ['stock', 'In Stock', counts?.inStock], ['out', 'Out of Stock', counts?.outOfStock]]} active={tab} onTab={setTab} search={search} onSearch={setSearch}>
      <StaffBranchField branches={branches} branchId={branchId} onBranch={onBranch} />
      <p>{ready ? 'Availability changes apply to this branch only.' : 'Choose a branch to see and change item availability.'}</p>
      <button className="staff-retry" onClick={menu.refresh} disabled={menu.loading || !!busyId || !ready}>Refresh menu</button>
    </StaffToolbar>
    <ErrorMessage error={error || menu.error} />
    {menu.error && <button className="staff-retry" onClick={menu.refresh}>Retry menu</button>}
    {notice && <p role="status" className="staff-notice">{notice}</p>}
    <div className="staff-menu-split">
      <aside className="staff-categories"><h1>Categories</h1><nav aria-label="Menu categories">{categories.map((category) => {
        const icon = iconOf(category)
        return <button type="button" key={category.id} aria-current={category.id === active?.id ? 'true' : undefined} onClick={() => setCategoryId(category.id)}>{category.iconUrl ? <img src={category.iconUrl} alt="" className="size-6 object-contain" /> : categoryFiles[icon.id] ? <StaffIcon file={categoryFiles[icon.id]} /> : <DesignIcon file={icon.file} />}<span>{category.name}</span><small>{category.count}</small></button>
      })}</nav>{menu.loading && !menu.data && ready && <Skeleton label="Loading categories" fields={3} />}{!menu.loading && menu.data && !categories.length && <p className="staff-empty">No items on this branch’s menu.</p>}</aside>
      <section className="staff-products" aria-busy={menu.loading}><header><span className="staff-category-badge">{active?.iconUrl ? <img src={active.iconUrl} alt="" className="size-full object-contain" /> : <StaffIcon file={activeIcon?.id === 'croissant' ? '42d02' : categoryFiles[activeIcon?.id] || '42d02'} />}</span><div><h2>{active?.name || 'Menu'}</h2><p>{active?.count ?? 0} items in this category</p></div></header>
        <div>{filtered.map((product) => <article className="staff-product" key={product.id}><div className="staff-product-image">{(product.photoThumbUrl || product.photoUrl) && <img src={product.photoThumbUrl || product.photoUrl} alt={product.name} />}</div><div className="staff-product-meta"><h3>{product.name}</h3><div>{product.prepMinutes != null && <><StaffIcon file="574a6" /><span>{product.prepMinutes} min</span><StaffIcon file="89d18" /></>}<p title={product.description || ''}>{product.description}</p></div></div><p className="staff-product-price">{product.hasSizes ? 'From ' : ''}{staffMoney(product.price, branding?.currencySymbol)}</p><button type="button" role="switch" aria-label={`Availability of ${product.name}`} aria-checked={!!product.inStock} disabled={!editable || !ready || !!busyId || menu.loading} title={!editable ? 'Your account cannot change availability.' : !ready ? 'Choose a branch first.' : undefined} onClick={() => toggle(product)}><span>{busyId === product.id ? 'Saving…' : product.inStock ? 'In Stock' : 'Sold Out'}</span><span className="staff-switch"><span /></span></button></article>)}</div>
        {menu.loading && !menu.data && ready && <Skeleton variant="detail" label="Loading menu items" />}
        {!menu.loading && !filtered.length && <p className="staff-empty">{!ready ? 'Choose a branch to see its menu.' : menu.error ? 'Menu items could not be loaded.' : 'No items match these filters.'}</p>}
      </section>
    </div>
  </>
}
