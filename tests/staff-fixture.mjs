import assert from 'node:assert/strict'

export function createStaffFixture() {
  const branches = [{ id: 'branch-1', name: 'Downtown Main Branch', isActive: true }, { id: 'branch-2', name: 'West End Branch', isActive: true }]
  const next = { placed: ['accepted', 'cancelled'], accepted: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'], ready: ['out_for_delivery', 'cancelled'], out_for_delivery: ['completed', 'cancelled'], completed: [], cancelled: [] }
  const names = ['Sarah Jenkins', 'Michael Smith', 'Emily Johnson', 'David Brown']
  const base = { branch: branches[0], currencySymbol: '$', paymentMethod: 'cod', paymentStatus: 'unpaid', subtotal: 1850, deliveryFee: 250, tax: 150, total: 2250, customer: { name: names[0], phone: '+1 (555) 321-9876' }, address: { addressLine1: '415 Sourdough Lane, Apt 3B', city: 'Austin TX' }, area: 'Sunset Blvrd Road, Main Street, Texas, US', placedAt: new Date(Date.now() - 12 * 60000).toISOString(), events: [{ to: 'placed', at: '2026-12-01T05:14Z' }, { to: 'preparing', at: '2026-12-01T05:13Z' }], items: [{ id: 'line1', quantity: 2, productName: 'Artisanal Sourdough Loaf', lineTotal: 1200 }, { id: 'line2', quantity: 1, productName: 'Flaky Butter Croissant', lineTotal: 250 }, { id: 'line3', quantity: 1, productName: 'Vanilla Bean Pastry Cup', lineTotal: 400 }] }
  const orders = names.map((name, i) => ({ ...structuredClone(base), id: `staff-order-${i}`, number: 2493 + i, customer: { ...base.customer, name }, total: [2250, 1875, 3000, 1500][i], fulfilment: i % 2 ? 'pickup' : 'delivery', status: ['preparing', 'ready', 'out_for_delivery', 'ready'][i] }))
  orders.push(...names.map((name, i) => ({ ...structuredClone(base), id: `done-${i}`, number: 2400 + i, customer: { ...base.customer, name }, fulfilment: i % 2 ? 'pickup' : 'delivery', status: 'completed', events: ['placed', 'preparing', 'ready', 'out_for_delivery', 'completed'].map((to, i) => ({ to, at: `2026-12-01T05:${String(14 + i).padStart(2, '0')}Z` })) })))
  const categories = ['Croissants', 'Donuts', 'Coffee', 'Bread', 'Cakes'].map((name, i) => ({ id: `cat-${i}`, name, isActive: true, productCount: i === 0 ? 5 : 0 }))
  const products = ['Flaky Butter Croissant', 'Almond Frangipane Croissant', 'Double Chocolate Croissant', 'Matcha Cream Cruffin', 'Savory Ham & Cheese Croissant'].map((name, i) => ({ id: `staff-product-${i}`, name, category: categories[0], description: ['Pan-seared salmon with lemon butter and capers.', 'Twice-baked croissant filled with rich almond cream.', 'Croissant filled with 2x chocolate cream.', 'Slow-roasted tomato soup with basil and crème fraîche.', 'Braised short ribs in red wine with root vegetables.'][i], price: [250, 350, 300, 450, 400][i], priceFrom: [250, 350, 300, 450, 400][i], isActive: true, prepTimeMinutes: 10, photo: { url: `/figma/catalog/${['031ca', 'af5c3', 'e9960', 'ed961', '3b32d'][i]}.png` }, branches: [{ id: 'branch-1', available: i !== 3 }, { id: 'branch-2', available: false }] }))
  const deliveries = [0, 1].map((i) => ({ ...structuredClone(base), id: `delivery-${i}`, number: 4000 + i, status: 'ready', amountDue: i ? 0 : base.total, paymentMethod: i ? 'card' : 'cod', paymentStatus: i ? 'paid' : 'unpaid', items: [{ productName: 'Croissant', quantity: 2, addons: ['Chocolate sauce'], note: 'Keep warm' }], owner: null }))
  const fixture = {
    orders, products, conflict: false, failAvailability: false, failOrders: false, deliveryConflict: false,
    user(role) { return { id: 'staff-user', role, name: 'Branch Staff', roleName: role, permissions: role === 'tenant_owner' ? ['*'] : role === 'tenant_manager' ? ['orders:view', 'orders:manage', 'menu:view', 'menu:edit', 'branches:view', 'branding:view'] : role === 'rider' ? ['deliveries:manage'] : role === 'viewer' ? [] : ['orders:view', 'orders:manage'], branchId: ['branch_staff', 'rider'].includes(role) ? 'branch-1' : null, tenant: { id: 'bakery-1', name: 'Ross Bakers Co', status: 'live' } } },
    handle({ path, method, body, role, url, send }) {
      const user = fixture.user(role)
      const page = Number(url.searchParams.get('page') || 1), limit = Number(url.searchParams.get('limit') || 10)
      const paged = (rows) => { send(rows.slice((page - 1) * limit, page * limit), 200, { pagination: { currentPage: page, itemsPerPage: limit, totalItems: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / limit)) } }); return true }
      if (path === 'me') { send(user); return true }
      if (path === 'branding') { assert.ok(user.permissions.includes('branding:view') || role === 'tenant_owner'); send({ currencySymbol: '$' }); return true }
      if (path === 'branches') { assert.equal(role, 'tenant_manager'); send(branches); return true }
      if (path.startsWith('orders')) {
        assert.notEqual(role, 'rider'); assert.ok(user.permissions.includes('orders:view'))
        if (path === 'orders' || path === 'orders/summary') {
          if (role === 'branch_staff') assert.equal(url.searchParams.has('branchId'), false)
          else assert.equal(url.searchParams.get('branchId'), 'branch-1')
        }
        if (path === 'orders/summary') { send({ active: orders.filter((o) => !['completed', 'cancelled'].includes(o.status)).length }); return true }
        if (path === 'orders') {
          if (fixture.failOrders) { fixture.failOrders = false; send({}, 503, { message: 'The kitchen queue is unavailable. Retry shortly.' }); return true }
          const status = url.searchParams.get('status'), fulfilment = url.searchParams.get('fulfilment'), q = url.searchParams.get('q')?.toLowerCase()
          return paged(orders.filter((order) => (status === 'active' ? !['completed', 'cancelled'].includes(order.status) : order.status === status) && (!fulfilment || order.fulfilment === fulfilment) && (!q || `${order.number} ${order.customer.name}`.toLowerCase().includes(q))).map((order) => ({ ...order, nextStatuses: order.fulfilment === 'pickup' && order.status === 'ready' ? ['completed', 'cancelled'] : next[order.status] })))
        }
        const order = orders.find((order) => order.id === path.split('/')[1]); assert.ok(order)
        if (method === 'POST') {
          assert.equal(path.endsWith('/status'), true)
          if (fixture.conflict) { fixture.conflict = false; order.status = body.status; send({}, 409); return true }
          assert.ok(next[order.status].includes(body.status) || (order.fulfilment === 'pickup' && body.status === 'completed'))
          order.status = body.status; order.events.push({ to: body.status, at: new Date().toISOString() })
        }
        send({ ...order, nextStatuses: order.fulfilment === 'pickup' && order.status === 'ready' ? ['completed', 'cancelled'] : next[order.status] }); return true
      }
      if (path === 'stock' || path.startsWith('stock/')) {
        assert.notEqual(role, 'rider'); assert.ok(user.permissions.includes('orders:manage'))
        const branchId = role === 'branch_staff' ? (assert.equal(url.searchParams.has('branchId') || !!body?.branchId, false), 'branch-1') : path === 'stock' ? url.searchParams.get('branchId') : body.branchId
        assert.ok(branchId, 'Owners and managers name the branch')
        const row = (product) => ({ id: product.id, name: product.name, description: product.description, prepMinutes: product.prepTimeMinutes, price: product.price, hasSizes: false, photoUrl: product.photo?.url, photoThumbUrl: null, category: { id: product.category.id, name: product.category.name }, inStock: product.branches.find((branch) => branch.id === branchId)?.available !== false })
        if (method === 'PATCH') {
          if (fixture.failAvailability) { fixture.failAvailability = false; send({}, 503, { message: 'Availability could not be saved. Try again.' }); return true }
          const product = products.find((product) => product.id === path.split('/')[2]); assert.ok(product)
          assert.equal(typeof body.inStock, 'boolean')
          product.branches.forEach((branch) => { if (branch.id === branchId) branch.available = body.inStock })
          send(row(product)); return true
        }
        const rows = products.map(row)
        send({ counts: { all: rows.length, inStock: rows.filter((r) => r.inStock).length, outOfStock: rows.filter((r) => !r.inStock).length }, categories: [{ id: categories[0].id, name: categories[0].name, count: rows.length, iconUrl: null }], products: rows }); return true
      }
      if (path.startsWith('menu/')) {
        assert.equal(role, 'tenant_manager')
        if (path === 'menu/categories') { send(categories); return true }
        if (path === 'menu/products') { assert.equal(url.searchParams.get('status'), 'all'); assert.equal(url.searchParams.has('branchId'), false); return paged(products) }
        const product = products.find((product) => product.id === path.split('/')[2]); assert.ok(product)
        if (method === 'PUT') {
          if (fixture.failAvailability) { fixture.failAvailability = false; send({}, 503, { message: 'Availability could not be saved. Try again.' }); return true }
          assert.deepEqual(Object.keys(body), ['unavailableBranchIds']); assert.ok(body.unavailableBranchIds.includes('branch-2'), 'Preserve other branch availability')
          product.branches.forEach((branch) => { branch.available = !body.unavailableBranchIds.includes(branch.id) })
        }
        send(product); return true
      }
      if (path.startsWith('deliveries')) {
        assert.equal(role, 'rider')
        if (path === 'deliveries/summary') { send({ available: deliveries.filter((d) => !d.owner).length, mine: deliveries.filter((d) => d.owner === 'staff-user' && d.status !== 'completed').length }); return true }
        if (path === 'deliveries') { const view = url.searchParams.get('view'); return paged(deliveries.filter((d) => view === 'mine' ? d.owner === 'staff-user' && d.status !== 'completed' : view === 'done' ? d.owner === 'staff-user' && d.status === 'completed' : !d.owner && d.status === 'ready')) }
        const item = deliveries.find((d) => d.id === path.split('/')[1]); assert.ok(item)
        const action = path.split('/')[2]
        if (action === 'pickup') {
          assert.equal(body.length, 0)
          if (fixture.deliveryConflict) { fixture.deliveryConflict = false; item.owner = 'someone-else'; item.status = 'out_for_delivery'; send({}, 409); return true }
          item.owner = 'staff-user'; item.status = 'out_for_delivery'
        }
        if (action === 'delivered') { assert.equal(body.length, 0); item.status = 'completed'; item.amountDue = 0; item.paymentStatus = 'paid' }
        if (action === 'release') { assert.ok(body.reason.length >= 3); item.status = 'ready'; item.owner = null }
        send(item); return true
      }
      throw new Error(`Staff portal requested unexpected endpoint ${method} ${path}`)
    },
  }
  return fixture
}
