import assert from 'node:assert/strict'

export async function runStaffChecks({ click, fill, wait, text, evaluate, cdp, capture, awaitRequest, requests, failures, browserErrors, fixture, origin }) {
  const navigate = async (path) => { await cdp('Page.navigate', { url: origin + path }) }
  const login = async (email) => { await fill('email', email); await fill('password', 'long-test-password'); await click('Sign in'); await wait('!!document.querySelector("[data-portal=staff]")') }
  const logout = async () => { await click('Sign out'); await wait(text('Welcome back')) }
  const select = async (label, value) => evaluate(`(()=>{const e=document.querySelector('select[aria-label="${label}"]');e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}));})()`)
  const search = async (value) => { await evaluate(`(()=>{const e=document.querySelector('.staff-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`); await new Promise((resolve) => setTimeout(resolve, 400)) }
  const reload = async () => { await navigate('/staff'); await wait('!!document.querySelector(".staff-primary")') }

  await login('manager@example.test'); await wait(text('Mark as Ready'))
  assert.equal(await evaluate('location.pathname'), '/staff')
  assert.equal(await evaluate('!!document.querySelector("#dashboard-sidebar")'), false)
  assert.deepEqual(await evaluate('[...document.querySelectorAll(".staff-header nav button")].map(e=>e.textContent.trim())'), ['Orders', 'Menu'])
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1024, deviceScaleFactor: 1, mobile: false })
  await capture('staff-preparing-desktop')
  const geometry = await evaluate(`(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};return {header:rect('.staff-header'),logo:rect('.staff-logo'),list:rect('.staff-order-list'),detail:rect('.staff-order-detail'),tabs:rect('.staff-tabs')}})()`)
  assert.equal(geometry.header.h, 101); assert.equal(geometry.logo.w, 343); assert.equal(geometry.detail.x, 721); assert.equal(geometry.detail.w, 689); assert.equal(geometry.detail.y, 186); assert.equal(geometry.tabs.w, 660)
  await click('Mark as Ready'); await wait(text('Dispatch Order')); await reload(); await capture('staff-ready-desktop')
  assert.equal((await awaitRequest('POST', 'orders/staff-order-0/status')).body.status, 'ready')
  await click('Dispatch Order'); await wait(text('Mark as Delivered')); await reload(); await capture('staff-dispatched-desktop')
  await click('Mark as Delivered'); await wait(text('Confirm cash collection'))
  assert.equal(fixture.orders[0].status, 'out_for_delivery', 'Opening cash confirmation must not complete an order')
  await click('Confirm collection'); await wait(text('Order #2493: Completed.')); await click('Completed', '[role=tab]'); await wait(text('Complete')); await capture('staff-completed-desktop')
  await search('Michael'); await wait('document.querySelectorAll(".staff-order-row").length===1')
  assert.equal((await awaitRequest('GET', 'orders', (r) => r.params.q === 'Michael')).params.status, 'completed')
  await search(''); await click('Pickup', '[role=tab]'); await wait('document.querySelectorAll(".staff-order-row").length===2')
  assert.ok(await evaluate('[...document.querySelectorAll(".staff-fulfilment")].every(e=>e.textContent==="Pickup")'))
  await search('no-matching-customer'); await wait(text('No orders match these filters.')); await search('')
  await click('All Active', '[role=tab]'); await wait(text('Mark as Collected'))
  await click('Filter', 'summary'); fixture.conflict = true
  await select('Staff order status', 'ready'); await wait(text('Mark as Collected'))
  await click('Mark as Collected'); await click('Confirm collection'); await wait(text('A colleague changed this order.'))
  await select('Staff order status', ''); await click('Filter', 'summary')
  fixture.failOrders = true; await click('Filter', 'summary'); await click('Refresh orders'); await wait(text('The kitchen queue is unavailable.')); await click('Retry orders'); await wait('!document.querySelector("[role=alert]")'); await click('Filter', 'summary')
  fixture.orders.push(...Array.from({ length: 12 }, (_, i) => ({ ...structuredClone(fixture.orders[0]), id: `extra-${i}`, number: 5000 + i, status: 'preparing' })))
  await click('Filter', 'summary'); await click('Refresh orders'); await wait(text('Page 1 of 2')); await click('Filter', 'summary'); await click('Next'); await wait(text('Page 2 of 2')); assert.equal((await awaitRequest('GET', 'orders', (r) => r.params.page === '2' && r.params.limit === '10')).params.page, '2')

  await click('Menu', '.staff-header nav button'); await wait(text('Flaky Butter Croissant')); await wait('document.querySelectorAll(".staff-product").length===5')
  await evaluate('document.querySelectorAll(".staff-product")[1].querySelector("button").focus()'); await capture('staff-menu-desktop')
  fixture.failAvailability = true
  await click('Availability of Flaky Butter Croissant'); await wait(text('Availability could not be saved.'))
  assert.equal(await evaluate('document.querySelector(".staff-product button").getAttribute("aria-checked")'), 'true')
  await click('Availability of Flaky Butter Croissant'); await wait(text('Flaky Butter Croissant is now out of stock'))
  assert.deepEqual((await awaitRequest('PUT', 'menu/products/staff-product-0/branches')).body, { unavailableBranchIds: ['branch-2', 'branch-1'] })
  await click('Out of Stock', '[role=tab]'); await wait('document.querySelectorAll(".staff-product").length===2')
  await click('Availability of Matcha Cream Cruffin'); await wait(text('Matcha Cream Cruffin is now in stock'))
  assert.deepEqual((await awaitRequest('PUT', 'menu/products/staff-product-3/branches')).body, { unavailableBranchIds: ['branch-2'] })
  await click('All', '[role=tab]'); await click('Filter', 'summary'); await select('Staff branch', 'branch-2'); await wait(text('Flaky Butter Croissant'))
  assert.equal(await evaluate('[...document.querySelectorAll(".staff-product button")].every(e=>e.getAttribute("aria-checked")==="false")'), true)
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await capture('staff-menu-mobile')
  await click('Filter', 'summary'); await select('Staff branch', 'branch-1'); await wait(text('Flaky Butter Croissant'))
  await click('Orders', '.staff-header nav button'); await wait('!!document.querySelector(".staff-order-detail h1")'); await capture('staff-orders-mobile')
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1024, deviceScaleFactor: 1, mobile: false })
  await logout()

  const branchStart = requests.length
  await login('branch@example.test'); await wait('!!document.querySelector(".staff-primary")')
  assert.deepEqual(await evaluate('[...document.querySelectorAll(".staff-header nav button")].map(e=>e.textContent.trim())'), ['Orders'])
  await navigate('/'); await wait('!!document.querySelector(".staff-order-row")'); assert.equal(await evaluate('location.pathname'), '/staff')
  await evaluate("history.pushState({}, '', '/'); dispatchEvent(new PopStateEvent('popstate'))"); assert.equal(await evaluate('location.pathname'), '/staff')
  assert.equal(requests.slice(branchStart).some((r) => /^(menu|branches|branding|overview|team|payments|deliveries)/.test(r.path)), false)
  await logout()

  const riderStart = requests.length
  await login('rider@example.test'); await wait(text('Take Delivery')); await wait(text('Chocolate sauce')); await capture('staff-rider-desktop')
  assert.equal(await evaluate('location.pathname'), '/staff')
  await click('Take Delivery'); await wait(text('Delivery picked up.')); await click('My Deliveries', '[role=tab]'); await wait(text('Mark as Delivered'))
  await click('Hand Delivery Back'); await fill('reason', 'My bike broke down'); await click('Hand delivery back'); await wait(text('Delivery returned to the available queue.'))
  assert.deepEqual((await awaitRequest('POST', 'deliveries/delivery-0/release')).body, { reason: 'My bike broke down' })
  await click('Available', '[role=tab]'); await wait(text('Take Delivery')); await click('Take Delivery'); await click('My Deliveries', '[role=tab]'); await wait(text('Mark as Delivered')); await click('Mark as Delivered'); await click('Confirm collection'); await wait(text('Delivery completed.'))
  await click('Completed', '[role=tab]'); await wait(text('Complete'))
  await click('Available', '[role=tab]'); await wait(text('Take Delivery')); fixture.deliveryConflict = true; await click('Take Delivery'); await wait(text('another rider took it'))
  assert.equal(requests.slice(riderStart).some((r) => /^(orders|menu|branches|branding|overview|team|payments)/.test(r.path)), false)
  await logout(); await login('viewer@example.test'); await wait(text('This account has no staff portal permissions.'))
  assert.equal(await evaluate('location.pathname'), '/staff')
  assert.equal(await evaluate('JSON.stringify({...localStorage}).includes("test-token")'), false)
  assert.deepEqual(failures, []); assert.deepEqual(browserErrors, [])
  console.log('PASS Staff portal: five Figma screens and asset geometry, desktop/mobile, all non-owner role routing, branch scoping, live queue/detail/counts/search/pagination, status conflicts and retry, cash confirmation, branch availability preservation, all six rider endpoints and competing claims')
}
