import test from 'node:test'
import assert from 'node:assert/strict'
import { translationsForm, translationsBody, translationsPatch } from '../src/dashboard/menu/menuLanguages.js'
import { extrasForm, extrasBody, createExtras } from '../src/dashboard/menu/productExtras.js'
import { prizeBody, loyaltyForm, loyaltyPatch } from '../src/dashboard/loyalty/loyaltyHelpers.js'
import { orderPriceLines, paymentLabel } from '../src/dashboard/orders/orderHelpers.js'
import { storeForm, storePatch, validateStoreLinks } from '../src/dashboard/settings/settingsHelpers.js'
import { createApiClient } from '../src/lib/api.js'

test('translations are trimmed, drop empty fields and are only sent when they change', () => {
  const form = translationsForm({ es: { name: 'Pan' }, ar: { name: 'خبز' } }, ['es'], ['name', 'description'])
  assert.deepEqual(form, { es: { name: 'Pan', description: '' } })
  assert.deepEqual(translationsBody({ es: { name: ' Pan ', description: '' }, ar: { name: '' } }), { es: { name: 'Pan' } })
  assert.equal(translationsPatch({ es: { name: 'Pan' } }, form), undefined)
  assert.deepEqual(translationsPatch({ es: { name: 'Pan' } }, { es: { name: '', description: '' } }), {})
  assert.deepEqual(translationsPatch({}, { es: { name: 'Pastel', description: 'Rico' } }), { es: { name: 'Pastel', description: 'Rico' } })
})

test('product extras convert money, keep allergen order and check the old price', () => {
  const form = { ...extrasForm({}), compareAtPrice: '12.50', calories: '320', allergens: ['eggs', 'gluten'], ingredients: 'flour, butter ,', isNew: true }
  assert.deepEqual(extrasBody(form, { price: 1000 }), { calories: 320, prepMinutes: null, unit: null, ingredients: ['flour', 'butter'], allergens: ['gluten', 'eggs'], isNew: true, compareAtPrice: 1250 })
  assert.throws(() => extrasBody({ ...form, compareAtPrice: '9' }, { price: 1000 }), /higher than the price/)
  assert.equal('compareAtPrice' in extrasBody(form, { hasSizes: true }), false)
  assert.throws(() => extrasBody({ ...form, prepMinutes: '0' }, { price: 1000 }))
  assert.deepEqual(createExtras(extrasBody(extrasForm({}), { price: 100 })), {})
  assert.deepEqual(extrasForm({ compareAtPrice: 2500, allergens: ['nuts'], ingredients: ['a', 'b'] }).compareAtPrice, '25')
})

test('scratch prizes and top-up limits follow the API rules', () => {
  assert.deepEqual(prizeBody({ kind: 'wallet', amount: '50', weight: '2', isActive: true }), { kind: 'wallet', weight: 2, isActive: true, amount: 5000 })
  assert.deepEqual(prizeBody({ kind: 'none', amount: '', weight: '5', isActive: true }), { kind: 'none', weight: 5, isActive: true, amount: 0 })
  assert.throws(() => prizeBody({ kind: 'points', amount: '1.5', weight: '1', isActive: true }))
  assert.throws(() => prizeBody({ kind: 'points', amount: '10', weight: '0', isActive: true }))
  const rules = { walletEnabled: true, pointsEnabled: false, pointsPerMajorUnit: 0, pointsValueMinor: 0, streakBonusPoints: 0, walletTopUpMin: 10000, walletTopUpMax: 5000000, scratchCardChance: 10, scratchCardValidDays: 30 }
  assert.deepEqual(loyaltyPatch(rules, { ...loyaltyForm(rules), walletTopUpEnabled: true, walletTopUpMax: '1000' }), { walletTopUpEnabled: true, walletTopUpMax: 100000 })
  assert.throws(() => loyaltyPatch(rules, { ...loyaltyForm(rules), walletTopUpMin: '2000', walletTopUpMax: '1000' }), /cannot be more than the largest/)
  assert.throws(() => loyaltyPatch(rules, { ...loyaltyForm(rules), scratchCardChance: '101' }))
})

test('order price lines show every part of the total and wallet payments', () => {
  const lines = orderPriceLines({ subtotal: 10000, discount: 1000, promoCode: 'SAVE10', deliveryFee: 200, deliveryOption: { name: 'Express', extraFee: 300 }, tax: 1500, taxRate: 16, taxLabel: 'GST', tip: 500, fulfilment: 'delivery' })
  assert.deepEqual(lines.map((line) => [line.label, line.amount]), [['Subtotal', 10000], ['Discount (promo SAVE10)', -1000], ['Delivery fee', 200], ['Express delivery', 300], ['GST (16%)', 1500], ['Tip', 500]])
  const included = orderPriceLines({ subtotal: 100, tax: 14, taxRate: 16, taxIncluded: true, fulfilment: 'pickup', deliveryFee: 0 })
  assert.deepEqual(included.map((line) => [line.label, line.informational]), [['Subtotal', false], ['Tax (16%), included in prices', true]])
  assert.equal(paymentLabel('wallet'), 'Wallet')
})

test('store links and languages are validated and only changes are sent', () => {
  const base = { name: 'Bakery', timezone: 'Asia/Karachi', currencyCode: 'PKR', currencySymbol: 'Rs', preset: 'violet', primary: '#903BFF', supportedLanguages: ['en'], defaultLanguage: 'en', termsUrl: null }
  const draft = { ...storeForm(base), supportedLanguages: ['en', 'es'], termsUrl: ' https://example.com/terms ' }
  assert.deepEqual(storePatch(base, storeForm(base)), {})
  assert.deepEqual(storePatch(base, draft), { termsUrl: 'https://example.com/terms', supportedLanguages: ['en', 'es'] })
  assert.equal(validateStoreLinks(draft), null)
  assert.ok(validateStoreLinks({ ...draft, privacyUrl: 'http://example.com' }).privacyUrl)
  assert.ok(validateStoreLinks({ ...draft, iosAppStoreId: '12ab' }).iosAppStoreId)
  assert.ok(validateStoreLinks({ ...draft, defaultLanguage: 'ar' }).defaultLanguage)
  assert.ok(validateStoreLinks({ ...draft, supportedLanguages: [] }).supportedLanguages)
})

test('API errors keep the stable code and field codes', async () => {
  const fetcher = async () => new Response(JSON.stringify({ success: false, code: 'validation_failed', message: 'Check the form', error: [{ path: 'promoCode', code: 'promo_not_better', message: 'A better discount already applies' }] }), { status: 422, headers: { 'Content-Type': 'application/json' } })
  const client = createApiClient({ baseUrl: 'https://api.test', fetcher })
  await assert.rejects(client.post('/v1/app/orders/quote', {}), (error) => error.code === 'validation_failed' && error.fieldCodes.promoCode === 'promo_not_better' && error.fieldErrors.promoCode === 'A better discount already applies')
})
