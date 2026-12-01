import test from 'node:test'
import assert from 'node:assert/strict'
import { portalHome, portalRedirect } from '../src/dashboard/auth/portalRoutes.js'

test('only tenant_owner lands in the owner workspace, regardless of permissions', () => {
  assert.equal(portalHome({ role: 'tenant_owner', permissions: [] }), '/')
  for (const role of ['tenant_manager', 'branch_staff', 'rider', 'viewer', 'future_role', undefined]) {
    assert.equal(portalHome({ role, permissions: ['*'] }), '/staff')
  }
})

test('staff landings and owner deep links cannot cross the portal boundary', () => {
  const staff = { role: 'tenant_manager' }
  for (const path of ['/', '/app', '/orders', '/staffing']) assert.equal(portalRedirect(staff, path), '/staff')
  for (const path of ['/staff', '/staff/', '/staff/orders']) assert.equal(portalRedirect(staff, path), null)
  for (const path of ['/staff', '/staff/orders']) assert.equal(portalRedirect({ role: 'tenant_owner' }, path), '/')
  assert.equal(portalRedirect({ role: 'tenant_owner' }, '/'), null)
})

test('public invitation and recovery routes stay accessible, including trailing slashes', () => {
  for (const role of ['tenant_owner', 'tenant_manager', 'branch_staff', 'rider']) {
    for (const path of ['/accept-invite', '/forgot-password', '/reset-password/']) assert.equal(portalRedirect({ role }, path), null)
  }
  assert.equal(portalRedirect(null, '/staff'), null)
})
