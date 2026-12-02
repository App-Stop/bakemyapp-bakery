import { toMinor } from '../../lib/tenant.js'

export const ALLERGENS = ['gluten', 'nuts', 'peanuts', 'dairy', 'eggs', 'soy', 'fish', 'shellfish', 'sesame']
export const allergenLabel = (key) => key.replace(/^./, (letter) => letter.toUpperCase())

export const extrasForm = (product = {}) => ({
  compareAtPrice: product.compareAtPrice == null ? '' : String(product.compareAtPrice / 100),
  calories: product.calories ?? '',
  prepMinutes: product.prepMinutes ?? '',
  unit: product.unit || '',
  ingredients: (product.ingredients || []).join(', '),
  allergens: product.allergens || [],
  isNew: !!product.isNew,
})

const wholeOrNull = (value, label, min, max) => {
  const text = String(value ?? '').trim()
  if (!text) return null
  const number = Number(text)
  if (!Number.isInteger(number) || number < min || number > max) throw Object.assign(new Error(`${label} must be a whole number from ${min} to ${max}.`), { fieldErrors: {} })
  return number
}

/**
 * The extra product fields as the API takes them. `price` is the single price in minor units (null with sizes):
 * an old price is only for products without sizes and must be higher than the price.
 */
export function extrasBody(form, { price = null, hasSizes = false } = {}) {
  const ingredients = form.ingredients.split(',').map((item) => item.trim()).filter(Boolean)
  if (ingredients.length > 40) throw new Error('List 40 ingredients at most.')
  if (ingredients.some((item) => item.length > 60)) throw new Error('Each ingredient can be at most 60 characters.')
  const compareAtPrice = hasSizes || !String(form.compareAtPrice).trim() ? null : toMinor(form.compareAtPrice)
  if (compareAtPrice != null && price != null && compareAtPrice <= price) throw Object.assign(new Error('The old price must be higher than the price.'), { fieldErrors: { compareAtPrice: 'The old price must be higher than the price' } })
  return {
    calories: wholeOrNull(form.calories, 'Calories', 0, 10000),
    prepMinutes: wholeOrNull(form.prepMinutes, 'Preparation time', 1, 1440),
    unit: form.unit.trim() || null,
    ingredients,
    allergens: ALLERGENS.filter((key) => form.allergens.includes(key)),
    isNew: !!form.isNew,
    ...(hasSizes ? {} : { compareAtPrice }),
  }
}

/** For a new product, leave out what was not filled in. */
export const createExtras = (body) => Object.fromEntries(Object.entries(body).filter(([key, value]) => value !== null && !(Array.isArray(value) && !value.length) && !(key === 'isNew' && !value)))
