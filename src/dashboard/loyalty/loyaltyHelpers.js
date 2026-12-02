import { changes, toMinor } from '../../lib/tenant.js'

// Defaults match the server's for a bakery that never saved these settings.
export const loyaltyForm = (rules) => ({ walletEnabled: !!rules.walletEnabled, pointsEnabled: !!rules.pointsEnabled, pointsPerMajorUnit: String(rules.pointsPerMajorUnit ?? 0), pointValue: String((rules.pointsValueMinor ?? 0) / 100), streakBonusPoints: String(rules.streakBonusPoints ?? 0),
  walletTopUpEnabled: !!rules.walletTopUpEnabled, walletTopUpMin: String((rules.walletTopUpMin ?? 10000) / 100), walletTopUpMax: String((rules.walletTopUpMax ?? 5000000) / 100),
  scratchCardsEnabled: !!rules.scratchCardsEnabled, scratchCardChance: String(rules.scratchCardChance ?? 0), scratchCardValidDays: String(rules.scratchCardValidDays ?? 30) })
const loyaltyBody = (form) => ({ walletEnabled: form.walletEnabled, pointsEnabled: form.pointsEnabled, pointsPerMajorUnit: Number(form.pointsPerMajorUnit), pointsValueMinor: toMinor(form.pointValue), streakBonusPoints: Number(form.streakBonusPoints),
  walletTopUpEnabled: form.walletTopUpEnabled, walletTopUpMin: toMinor(form.walletTopUpMin), walletTopUpMax: toMinor(form.walletTopUpMax),
  scratchCardsEnabled: form.scratchCardsEnabled, scratchCardChance: Number(form.scratchCardChance), scratchCardValidDays: Number(form.scratchCardValidDays) })
export function loyaltyPatch(base, form) {
  const next = loyaltyBody(form)
  if (!String(form.pointsPerMajorUnit).trim() || !Number.isFinite(next.pointsPerMajorUnit) || next.pointsPerMajorUnit < 0 || next.pointsPerMajorUnit > 1000) throw new Error('Points earned must be between 0 and 1,000 per 1.00 spent.')
  if (!String(form.streakBonusPoints).trim() || !Number.isSafeInteger(next.streakBonusPoints) || next.streakBonusPoints < 0) throw new Error('The streak bonus must be a whole number of points, zero or more.')
  if (next.walletTopUpMin < 1 || next.walletTopUpMax < 1) throw new Error('Top-up limits must be more than zero.')
  if (next.walletTopUpMin > next.walletTopUpMax) throw Object.assign(new Error('The smallest top-up cannot be more than the largest.'), { fieldErrors: { walletTopUpMin: 'The smallest top-up cannot be more than the largest.' } })
  if (!String(form.scratchCardChance).trim() || !Number.isFinite(next.scratchCardChance) || next.scratchCardChance < 0 || next.scratchCardChance > 100) throw new Error('The scratch card chance must be between 0 and 100 percent.')
  if (!Number.isSafeInteger(next.scratchCardValidDays) || next.scratchCardValidDays < 1 || next.scratchCardValidDays > 365) throw new Error('A scratch card must last 1 to 365 days.')
  return changes(loyaltyBody(loyaltyForm(base)), next)
}
/** A scratch card prize: points, wallet money (minor units) or "better luck next time", with a relative weight. */
export function prizeBody(form, original) {
  const body = { kind: form.kind, weight: Number(form.weight), isActive: form.isActive }
  if (!['points', 'wallet', 'none'].includes(body.kind)) throw new Error('Choose points, wallet money or nothing.')
  if (!Number.isSafeInteger(body.weight) || body.weight < 1) throw new Error('The weight must be a whole number of at least 1.')
  if (body.kind === 'points') { body.amount = Number(form.amount); if (!Number.isSafeInteger(body.amount) || body.amount < 1) throw new Error('Enter a whole number of points of at least 1.') }
  if (body.kind === 'wallet') { body.amount = toMinor(form.amount); if (body.amount < 1) throw new Error('Enter a wallet amount greater than zero.') }
  if (body.kind === 'none') body.amount = 0
  return original ? changes(original, body) : body
}
export function rewardBody(form, original) {
  const body = { title: form.title.trim(), description: form.description.trim() || null, pointsCost: Number(form.pointsCost), sortOrder: Number(form.sortOrder), isActive: form.isActive }
  if (!body.title || !Number.isSafeInteger(body.pointsCost) || body.pointsCost < 1) throw new Error('Enter a reward title and a whole points cost of at least 1.')
  if (!String(form.sortOrder).trim() || !Number.isSafeInteger(body.sortOrder)) throw new Error('Display position must be a whole number.')
  return original ? changes(original, body) : body
}
export function walletCreditBody(amount, reason) {
  const body = { amount: toMinor(amount), reason: reason.trim() }
  if (body.amount < 1) throw new Error('Enter a credit amount greater than zero.')
  if (!body.reason || body.reason.length > 200) throw new Error('Enter a reason of up to 200 characters for the customer.')
  return body
}
