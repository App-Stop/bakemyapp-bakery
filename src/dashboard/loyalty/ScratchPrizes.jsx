import { rowsOf } from '../../lib/records'
import { useState } from 'react'
import { tenant, money } from '../../lib/tenant'
import { useTenant } from '../../lib/TenantContext'
import { useRemote } from '../../lib/useRemote'
import { CatalogModal } from '../shared/CatalogUI'
import { ErrorMessage, Field, buttonClass, cardClass, primaryClass } from '../shared/ApiUI'
import { RemoteState } from '../shared/WorkspaceUI'
import { SettingsToggle } from '../settings/SettingsToggle'
import { prizeBody } from './loyaltyHelpers'

const kinds = { points: 'Points', wallet: 'Wallet money', none: 'Better luck next time' }

/** `/loyalty/scratch-prizes`: what a scratch card can reveal, each with a weight (twice the weight, twice as likely). */
export function ScratchPrizes() {
  const { branding } = useTenant()
  const symbol = branding?.currencySymbol || 'Rs'
  const remote = useRemote(() => tenant.get('loyalty/scratch-prizes'), [])
  const rules = useRemote(() => tenant.get('loyalty'), [])
  const [editor, setEditor] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const rows = rowsOf(remote.data?.data, 'prizes')
  const active = rows.filter((prize) => prize.isActive)
  const totalWeight = active.reduce((sum, prize) => sum + (prize.weight || 0), 0)
  const settings = rules.data?.data
  const describe = (prize) => prize.kind === 'wallet' ? money(prize.amount, symbol) : prize.kind === 'points' ? `${(prize.amount ?? 0).toLocaleString()} points` : 'Nothing this time'
  const unusable = (prize) => (prize.kind === 'points' && settings && !settings.pointsEnabled) || (prize.kind === 'wallet' && settings && !settings.walletEnabled)
  const act = async (action) => { setBusy(true); setError(null); try { await action(); await remote.refresh() } catch (err) { setError(err) } finally { setBusy(false) } }
  return <section className={`${cardClass} workspace-stack`}>
    <div className="workspace-card-heading"><div><h2>Scratch card prizes</h2><p className="workspace-hint">A completed order can give a scratch card (set the chance under Wallet & points). Cards only show in the app when scratch cards are on and at least one prize is active.</p></div><div className="workspace-actions"><button className={buttonClass} disabled={remote.loading || busy} onClick={remote.refresh}>Refresh prizes</button><button className={primaryClass} onClick={() => setEditor({})}>Add prize</button></div></div>
    {settings && !settings.scratchCardsEnabled && <p className="workspace-hint" role="status">Scratch cards are switched off. Turn them on under Wallet & points.</p>}
    <ErrorMessage error={error} />
    <RemoteState remote={remote} label="prizes" empty={!rows.length}><div className="workspace-grid">{rows.map((prize) => <article key={prize.id} className="workspace-stack rounded-2xl border border-[#f0ece9] p-5">
      <div className="workspace-card-heading"><h3 className="font-semibold">{describe(prize)}</h3><span className={`workspace-badge ${prize.isActive ? '' : 'workspace-badge-muted'}`}>{prize.isActive ? 'Active' : 'Off'}</span></div>
      <p className="workspace-hint">{kinds[prize.kind] || prize.kind} · weight {prize.weight}{prize.isActive && totalWeight ? ` · about ${Math.round((prize.weight / totalWeight) * 100)}% of cards` : ''}</p>
      {unusable(prize) && <p className="workspace-hint">Not paid out while {prize.kind === 'points' ? 'points are' : 'the wallet is'} switched off.</p>}
      <div className="workspace-actions"><button className={buttonClass} onClick={() => setEditor(prize)}>Edit prize</button><button className={buttonClass} disabled={busy} onClick={() => act(() => tenant.patch(`loyalty/scratch-prizes/${prize.id}`, { isActive: !prize.isActive }))}>{prize.isActive ? 'Switch off' : 'Switch on'}</button><button className={buttonClass} onClick={() => { setError(null); setDeleting(prize) }}>Delete prize</button></div>
    </article>)}</div></RemoteState>
    {editor && <PrizeEditor prize={editor} symbol={symbol} onClose={() => setEditor(null)} onSaved={async () => { setEditor(null); await remote.refresh() }} />}
    {deleting && <CatalogModal title="Delete this prize?" busy={busy} onClose={() => setDeleting(null)}><div className="workspace-stack"><p className="workspace-hint">“{describe(deleting)}” will no longer be won. Cards already revealed keep their prize.</p><ErrorMessage error={error} /><div className="workspace-actions justify-end"><button className={buttonClass} disabled={busy} onClick={() => setDeleting(null)}>Keep prize</button><button className={primaryClass} disabled={busy} onClick={() => act(async () => { await tenant.delete(`loyalty/scratch-prizes/${deleting.id}`); setDeleting(null) })}>{busy ? 'Deleting…' : 'Confirm delete prize'}</button></div></div></CatalogModal>}
  </section>
}
function PrizeEditor({ prize, symbol, onClose, onSaved }) {
  const [form, setForm] = useState({ kind: prize.kind || 'points', amount: prize.kind === 'wallet' ? String((prize.amount ?? 0) / 100) : prize.amount ?? '', weight: prize.weight ?? 1, isActive: prize.isActive ?? true })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const save = async (event) => { event.preventDefault(); setBusy(true); setError(null); try { const body = prizeBody(form, prize.id ? prize : null); if (prize.id) { if (Object.keys(body).length) await tenant.patch(`loyalty/scratch-prizes/${prize.id}`, body) } else await tenant.post('loyalty/scratch-prizes', body); await onSaved() } catch (err) { setError(err) } finally { setBusy(false) } }
  return <CatalogModal title={prize.id ? 'Edit scratch card prize' : 'Add scratch card prize'} busy={busy} onClose={onClose}><form className="workspace-stack" onSubmit={save}><ErrorMessage error={error} /><fieldset disabled={busy} className="workspace-stack">
    <Field label="Prize" name="kind" errors={error?.fieldErrors}><select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value, amount: '' })} className="w-full rounded-xl border border-[#e8e8e8] bg-white p-3 text-ink outline-none focus:border-brand">{Object.entries(kinds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field>
    <div className="module-grid">{form.kind !== 'none' && <Field label={form.kind === 'wallet' ? `Amount (${symbol})` : 'Points'} name="amount" type="number" min={form.kind === 'wallet' ? 0.01 : 1} step={form.kind === 'wallet' ? '0.01' : 1} required value={form.amount} errors={error?.fieldErrors} onChange={(e) => setForm({ ...form, amount: e.target.value })} />}<Field label="Weight" name="weight" type="number" min={1} step={1} required value={form.weight} errors={error?.fieldErrors} onChange={(e) => setForm({ ...form, weight: e.target.value })} /></div>
    <p className="workspace-hint">A prize with twice the weight is twice as likely.</p>
    <div className="module-toggle"><span>Active</span><SettingsToggle ariaLabel="Prize active" checked={form.isActive} onChange={(value) => setForm({ ...form, isActive: value })} /></div>
    <div className="workspace-actions justify-end"><button type="button" className={buttonClass} onClick={onClose}>Cancel</button><button className={primaryClass}>{busy ? 'Saving…' : 'Save prize'}</button></div>
  </fieldset></form></CatalogModal>
}
