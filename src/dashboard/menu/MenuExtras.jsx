import { useState } from 'react'
import { rowsOf } from '../../lib/records'
import { money, tenant } from '../../lib/tenant'
import { useRemote } from '../../lib/useRemote'
import { ErrorMessage, Field, buttonClass } from '../shared/ApiUI'
import { LANGUAGE_NAMES } from './menuLanguages'

/** One input per extra language and field, e.g. Spanish name and Spanish description. */
export function TranslationFields({ languages, value, onChange, fields = [['name', 'Name', 120]], prefix = 'translations', errors, compact = false }) {
  if (!languages.length) return null
  return <div className={compact ? 'grid gap-2 sm:grid-cols-2' : 'flex flex-col gap-3'}>{languages.map((code) => fields.map(([field, label, max]) => <Field key={`${code}.${field}`} label={`${label} (${LANGUAGE_NAMES[code] || code})`} name={`${prefix}.${code}.${field}`} dir={code === 'ar' ? 'rtl' : undefined} lang={code} maxLength={max} value={value?.[code]?.[field] ?? ''} errors={errors} onChange={(event) => onChange({ ...value, [code]: { ...value?.[code], [field]: event.target.value } })} />))}</div>
}

const ICON_TYPES = ['image/png', 'image/jpeg', 'image/webp']
async function validateIcon(file) {
  if (!ICON_TYPES.includes(file.type)) throw new Error('Choose a PNG, JPEG or WebP icon.')
  if (file.size > 1024 * 1024) throw new Error('The icon must be at most 1 MB.')
  const bitmap = await createImageBitmap(file)
  const valid = bitmap.width >= 48 && bitmap.height >= 48 && bitmap.width <= 2048 && bitmap.height <= 2048
  bitmap.close()
  if (!valid) throw new Error('The icon must be 48 to 2048 pixels on each side.')
}

/** `POST`/`DELETE /menu/categories/:id/icon`: the picture is the request body; the answer is the category. */
export function CategoryIconField({ category, onChanged }) {
  const [iconUrl, setIconUrl] = useState(category.iconUrl || null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const run = async (action) => { setBusy(true); setError(null); try { const result = await action(); setIconUrl(result.data?.iconUrl ?? null); await onChanged?.() } catch (err) { setError(err) } finally { setBusy(false) } }
  return <div className="flex flex-col gap-2"><span className="text-sm font-medium text-body">Category icon</span><ErrorMessage error={error} /><div className="flex items-center gap-3">{iconUrl ? <img src={iconUrl} alt={`${category.name} icon`} className="size-12 rounded-lg object-contain" /> : <span className="text-xs text-muted">No icon yet</span>}<label className={buttonClass}>{busy ? 'Uploading…' : iconUrl ? 'Replace icon' : 'Upload icon'}<input type="file" className="hidden" disabled={busy} aria-label="Upload category icon" accept={ICON_TYPES.join(',')} onChange={async (event) => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; try { await validateIcon(file) } catch (err) { setError(err); return } run(() => tenant.post(`menu/categories/${category.id}/icon`, file)) }} /></label>{iconUrl && <button type="button" className={buttonClass} disabled={busy} onClick={() => run(() => tenant.delete(`menu/categories/${category.id}/icon`))}>Remove icon</button>}</div><small className="text-xs text-muted">PNG, JPEG or WebP, 48 to 2048 pixels, up to 1 MB. Shown on the category chip in the app.</small></div>
}

/**
 * "Goes well with": up to 8 products shown beside a basket (`GET`/`PUT /menu/{products|categories}/:id/suggestions`).
 * A product's own list wins over its category's.
 */
export function SuggestionsEditor({ target, id, excludeId, symbol, editable = true }) {
  const saved = useRemote(() => tenant.get(`menu/${target}/${id}/suggestions`), [target, id])
  const catalogue = useRemote(() => tenant.list('menu/products', { status: 'active', limit: 100 }), [])
  const [picked, setPicked] = useState(null)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const savedRows = rowsOf(saved.data?.data, 'suggestions')
  const ids = picked ?? savedRows.map((row) => row.id)
  const products = rowsOf(catalogue.data?.data, 'products')
  const known = new Map([...savedRows, ...products].map((row) => [row.id, row]))
  const options = products.filter((product) => product.id !== excludeId && !ids.includes(product.id) && product.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8)
  const save = async () => { setBusy(true); setError(null); setNotice(''); try { await tenant.put(`menu/${target}/${id}/suggestions`, { productIds: ids }); await saved.refresh(); setPicked(null); setNotice('Suggestions saved.') } catch (err) { setError(err) } finally { setBusy(false) } }
  return <section className="flex flex-col gap-3 border-t border-gray-100 pt-4" aria-label="Goes well with"><h3 className="font-semibold">Goes well with</h3><p className="text-xs text-muted">Up to 8 items the app suggests beside the basket{target === 'categories' ? ' for products in this category (a product’s own list wins)' : ''}.</p><ErrorMessage error={error || saved.error || catalogue.error} />{notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
    <ol className="flex flex-col gap-2">{ids.map((productId, index) => { const product = known.get(productId); return <li key={productId} className="flex items-center justify-between gap-2 text-sm"><span>{index + 1}. {product?.name || 'Product'}{product?.price != null ? ` · ${money(product.price, symbol)}` : ''}{product && product.isActive === false ? ' (switched off)' : ''}</span>{editable && <span className="flex gap-1"><button type="button" className={buttonClass} disabled={busy || index === 0} aria-label={`Move ${product?.name || 'product'} up`} onClick={() => setPicked(ids.map((value, i) => i === index - 1 ? productId : i === index ? ids[index - 1] : value))}>↑</button><button type="button" className={buttonClass} disabled={busy} aria-label={`Remove ${product?.name || 'product'}`} onClick={() => setPicked(ids.filter((value) => value !== productId))}>×</button></span>}</li> })}{!ids.length && <li className="text-sm text-muted">No suggestions.</li>}</ol>
    {editable && ids.length < 8 && <div className="flex flex-col gap-2"><input type="search" aria-label="Find a product to suggest" placeholder="Find a product to suggest" value={query} onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault() }} onChange={(event) => setQuery(event.target.value)} className="w-full rounded-xl border border-[#e8e8e8] bg-white p-3 text-sm outline-none focus:border-brand" />{query.trim() && <div className="flex flex-wrap gap-2">{options.map((product) => <button type="button" key={product.id} className={buttonClass} onClick={() => { setPicked([...ids, product.id]); setQuery('') }}>+ {product.name}</button>)}{!options.length && <span className="text-xs text-muted">No matching products.</span>}</div>}</div>}
    {editable && picked && <div className="flex gap-2"><button type="button" className={buttonClass} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save suggestions'}</button><button type="button" className={buttonClass} disabled={busy} onClick={() => setPicked(null)}>Discard</button></div>}
  </section>
}
