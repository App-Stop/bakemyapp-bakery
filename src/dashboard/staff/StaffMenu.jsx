import { useRef, useState } from 'react'
import { useTenant } from '../../lib/TenantContext'
import { can } from '../../lib/tenant'
import { useRemote } from '../../lib/useRemote'
import { ErrorMessage } from '../shared/ApiUI'
import { Skeleton } from '../shared/Skeleton'
import { DesignIcon } from '../shared/CatalogUI'
import { categoryIcon } from '../menu/categoryIcons'
import { StaffBranchField, StaffIcon, StaffToolbar } from './StaffUI'
import { branchAvailable, loadStaffMenu, setBranchAvailability, staffMoney } from './staffHelpers'

const categoryFiles = { croissant: '7904c', donut: '9055f', coffee: 'cfcfe', bread: '92467', cake: '3e426' }

export function StaffMenu({ branchId, branches, onBranch }) {
  const { user, branding } = useTenant()
  const [categoryId, setCategoryId] = useState('')
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState('all')
  const [busyId, setBusyId] = useState(null)
  const lock = useRef(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const menu = useRemote(() => loadStaffMenu(branchId), [branchId], { poll: 30000 })
  const categories = menu.data?.categories || []
  const products = (menu.data?.products || []).filter((product) => categories.some((category) => category.id === product.category?.id))
  const active = categories.find((category) => category.id === categoryId) || categories[0]
  const available = (product) => branchAvailable(product, branchId)
  const inStock = products.filter(available).length
  const filtered = products.filter((product) => product.category?.id === active?.id && product.name.toLowerCase().includes(search.trim().toLowerCase()) && (tab === 'all' || (tab === 'stock' ? available(product) : !available(product))))
  const toggle = async (product) => {
    if (lock.current) return
    lock.current = true; setBusyId(product.id); setError(null); setNotice('')
    try {
      await setBranchAvailability(product.id, branchId, !available(product))
      setNotice(`${product.name} is now ${available(product) ? 'out of stock' : 'in stock'} at this branch.`)
      await menu.refresh()
    } catch (err) { setError(err) } finally { lock.current = false; setBusyId(null) }
  }
  const activeIcon = active ? categoryIcon(active, user.tenant?.id || user.id) : null
  return <>
    <StaffToolbar menu tabs={[[ 'all', 'All', menu.data ? products.length : undefined ], ['stock', 'In Stock', menu.data ? inStock : undefined], ['out', 'Out of Stock', menu.data ? products.length - inStock : undefined]]} active={tab} onTab={setTab} search={search} onSearch={setSearch}>
      <StaffBranchField branches={branches} branchId={branchId} onBranch={onBranch} />
      <p>{branchId ? 'Availability changes apply to this branch.' : 'Choose a branch to change item availability.'}</p>
      <button className="staff-retry" onClick={menu.refresh} disabled={menu.loading || !!busyId}>Refresh menu</button>
    </StaffToolbar>
    <ErrorMessage error={error || menu.error} />
    {menu.error && <button className="staff-retry" onClick={menu.refresh}>Retry menu</button>}
    {notice && <p role="status" className="staff-notice">{notice}</p>}
    <div className="staff-menu-split">
      <aside className="staff-categories"><h1>Categories</h1><nav aria-label="Menu categories">{categories.map((category) => {
        const icon = categoryIcon(category, user.tenant?.id || user.id)
        return <button type="button" key={category.id} aria-current={category.id === active?.id ? 'true' : undefined} onClick={() => setCategoryId(category.id)}>{categoryFiles[icon.id] ? <StaffIcon file={categoryFiles[icon.id]} /> : <DesignIcon file={icon.file} />}<span>{category.name}</span><small>{products.filter((product) => product.category?.id === category.id).length}</small></button>
      })}</nav>{menu.loading && !menu.data && <Skeleton label="Loading categories" fields={3} />}{!menu.loading && !categories.length && <p className="staff-empty">No active categories.</p>}</aside>
      <section className="staff-products" aria-busy={menu.loading}><header><span className="staff-category-badge"><StaffIcon file={activeIcon?.id === 'croissant' ? '42d02' : categoryFiles[activeIcon?.id] || '42d02'} /></span><div><h2>{active?.name || 'Menu'}</h2><p>{products.filter((product) => product.category?.id === active?.id).length} items in this category</p></div></header>
        <div>{filtered.map((product) => <article className="staff-product" key={product.id}><div className="staff-product-image">{product.photo?.url && <img src={product.photo.url} alt={product.name} />}</div><div className="staff-product-meta"><h3>{product.name}</h3><div>{product.prepTimeMinutes != null && <><StaffIcon file="574a6" /><span>{product.prepTimeMinutes} min</span><StaffIcon file="89d18" /></>}<p title={product.description || ''}>{product.description}</p></div></div><p className="staff-product-price">{product.hasSizes ? 'From ' : ''}{staffMoney(product.priceFrom ?? product.price, branding?.currencySymbol)}</p><button type="button" role="switch" aria-label={`Availability of ${product.name}`} aria-checked={!!available(product)} disabled={!can(user, 'menu:edit') || !branchId || !product.isActive || !!busyId || menu.loading} title={!can(user, 'menu:edit') ? 'Your account cannot change menu availability.' : !product.isActive ? 'Disabled for the bakery. Ask your owner to enable it.' : !branchId ? 'Choose a branch first.' : undefined} onClick={() => toggle(product)}><span>{busyId === product.id ? 'Saving…' : available(product) ? 'In Stock' : 'Sold Out'}</span><span className="staff-switch"><span /></span></button></article>)}</div>
        {menu.loading && !menu.data && <Skeleton variant="detail" label="Loading menu items" />}
        {!menu.loading && !filtered.length && <p className="staff-empty">{menu.error ? 'Menu items could not be loaded.' : 'No items match these filters.'}</p>}
      </section>
    </div>
  </>
}
