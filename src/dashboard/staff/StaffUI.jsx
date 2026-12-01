import { DesignIcon } from '../shared/CatalogUI'

// These assets are byte-for-byte matches of the assets already used by the owner panel.
const existing = new Set(['4b588', '8a13e', 'cf619', '0f62e', '3f3c2'])
export function StaffIcon({ file, className = '' }) {
  return <DesignIcon file={file} folder={existing.has(file) ? 'catalog' : 'staff'} className={className} />
}

export function StaffDivider() {
  return <div className="staff-divider" aria-hidden="true"><StaffIcon file="e54fd" /></div>
}

export function StaffToolbar({ tabs, active, onTab, search, onSearch, menu = false, children }) {
  return <div className="staff-toolbar">
    <div className="staff-tabs" role="tablist" aria-label={menu ? 'Menu availability' : 'Order status'}>{tabs.map(([id, label, count]) => <button type="button" role="tab" key={id} aria-label={label} aria-selected={active === id} onClick={() => onTab(id)}>{label}<span>{count ?? '—'}</span></button>)}</div>
    <div className="staff-tools"><label className="staff-search"><StaffIcon file="8a13e" /><input aria-label={menu ? 'Search items' : 'Search orders'} placeholder={menu ? 'Search items..' : 'Search order #, customer...'} value={search} onChange={(event) => onSearch(event.target.value)} /></label><details className="staff-filter"><summary>Filter<StaffIcon file="e8910" /></summary><div className="staff-filter-panel">{children}</div></details></div>
  </div>
}

export function StaffBranchField({ branches, branchId, onBranch }) {
  return branches?.length > 1 ? <label>Branch<select aria-label="Staff branch" value={branchId} onChange={(event) => onBranch(event.target.value)}>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label> : null
}
