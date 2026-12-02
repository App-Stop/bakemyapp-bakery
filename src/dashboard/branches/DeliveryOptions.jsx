import { useState } from 'react'
import { rowsOf } from '../../lib/records'
import { tenant, toMinor, money } from '../../lib/tenant'
import { useRemote } from '../../lib/useRemote'
import { ErrorMessage } from '../shared/ApiUI'
import { CatalogField } from '../shared/CatalogUI'
import { Skeleton } from '../shared/Skeleton'

const toForm = (option) => ({ id: option.id, name: option.name || '', extraFee: String((option.extraFee || 0) / 100), etaMinutes: option.etaMinutes ?? '' })

/**
 * `GET`/`PUT /branches/:id/delivery-options`: ways a branch delivers (Standard, Express…), at most five. The whole
 * list is replaced on save; options keep their id, and the first one is the default the customer gets.
 */
export function DeliveryOptions({ branchId, symbol = 'Rs', editable }) {
  const remote = useRemote(() => tenant.get(`branches/${branchId}/delivery-options`), [branchId])
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const saved = rowsOf(remote.data?.data, 'deliveryOptions').map(toForm)
  const list = rows ?? saved
  const change = (next) => { setRows(next); setNotice('') }
  const update = (index, patch) => change(list.map((row, i) => i === index ? { ...row, ...patch } : row))
  const save = async () => {
    setBusy(true); setError(null); setNotice('')
    try {
      const names = new Set()
      const deliveryOptions = list.map((row, index) => {
        const name = row.name.trim()
        if (!name) throw Object.assign(new Error('Give every delivery option a name.'), { fieldErrors: { [`deliveryOptions.${index}.name`]: 'Enter the name' } })
        if (names.has(name.toLowerCase())) throw Object.assign(new Error('Each delivery option needs its own name.'), { fieldErrors: { [`deliveryOptions.${index}.name`]: 'This name is already used' } })
        names.add(name.toLowerCase())
        const eta = String(row.etaMinutes).trim()
        if (eta && (!Number.isInteger(Number(eta)) || Number(eta) < 0 || Number(eta) > 1440)) throw Object.assign(new Error('Estimated time must be 0 to 1440 whole minutes.'), { fieldErrors: { [`deliveryOptions.${index}.etaMinutes`]: 'Use whole minutes' } })
        return { ...(row.id ? { id: row.id } : {}), name, extraFee: toMinor(row.extraFee || '0'), etaMinutes: eta ? Number(eta) : null }
      })
      await tenant.put(`branches/${branchId}/delivery-options`, { deliveryOptions })
      await remote.refresh(); setRows(null); setNotice('Delivery options saved.')
    } catch (err) { setError(err) } finally { setBusy(false) }
  }
  return <section className="branch-employee-access" aria-label="Delivery options"><div><h3>Delivery options</h3><p>Offer choices such as Standard and Express, each with an extra fee and estimated time. The first option is the default; customers who choose nothing get it.</p></div>
    <ErrorMessage error={error || remote.error} />
    {notice && <p role="status" className="catalog-notice">{notice}</p>}
    {remote.loading && !remote.data && <Skeleton label="Loading delivery options" fields={2} />}
    {remote.data && <fieldset disabled={!editable || busy} className="flex flex-col gap-3">
      {!list.length && <p>No delivery options: customers get the branch’s standard delivery.</p>}
      {list.map((row, index) => <div key={row.id || `new-${index}`} className="flex flex-col gap-2 border-b border-gray-100 pb-3">
        <div className="catalog-field-row"><CatalogField label={index === 0 ? 'Name (default)' : 'Name'} name={`deliveryOptions.${index}.name`} value={row.name} maxLength={60} errors={error?.fieldErrors} onChange={(event) => update(index, { name: event.target.value })} /><CatalogField label={`Extra fee (${symbol})`} name={`deliveryOptions.${index}.extraFee`} type="number" min={0} step="0.01" value={row.extraFee} errors={error?.fieldErrors} onChange={(event) => update(index, { extraFee: event.target.value })} /><CatalogField label="Estimated minutes" name={`deliveryOptions.${index}.etaMinutes`} type="number" min={0} max={1440} step={1} value={row.etaMinutes} errors={error?.fieldErrors} onChange={(event) => update(index, { etaMinutes: event.target.value })} /></div>
        <div className="flex flex-wrap gap-2">{index > 0 && <button type="button" className="catalog-button" onClick={() => change([row, ...list.filter((_, i) => i !== index)])}>Make default</button>}<button type="button" className="catalog-button" onClick={() => change(list.filter((_, i) => i !== index))}>Remove</button>{row.id && Number(row.extraFee) > 0 && <small className="self-center">+{money(toMinorSafe(row.extraFee), symbol)}</small>}</div>
      </div>)}
      {editable && <div className="flex flex-wrap gap-2"><button type="button" className="catalog-button" disabled={list.length >= 5} onClick={() => change([...list, { name: list.length ? '' : 'Standard', extraFee: '0', etaMinutes: '' }])}>Add delivery option</button>{rows && <><button type="button" className="catalog-button catalog-primary" onClick={save}>{busy ? 'Saving…' : 'Save delivery options'}</button><button type="button" className="catalog-button" onClick={() => { setRows(null); setError(null) }}>Discard</button></>}</div>}
      {list.length >= 5 && <small>A branch can have 5 delivery options at most.</small>}
    </fieldset>}
  </section>
}
const toMinorSafe = (value) => { try { return toMinor(value) } catch { return 0 } }
