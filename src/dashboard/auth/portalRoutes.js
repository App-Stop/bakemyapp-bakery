// The owner workspace is reserved for the exact tenant_owner role.
export const portalHome = (user) => user?.role === 'tenant_owner' ? '/' : '/staff'

export function portalRedirect(user, pathname) {
  if (!user || ['/accept-invite', '/forgot-password', '/reset-password'].includes(pathname.replace(/\/+$/, ''))) return null
  const staffPath = pathname === '/staff' || pathname.startsWith('/staff/')
  if (portalHome(user) === '/staff') return staffPath ? null : '/staff'
  return staffPath ? '/' : null
}
