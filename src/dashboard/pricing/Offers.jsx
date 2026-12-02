import { useState } from 'react'
import { tenant } from '../../lib/tenant'
import { ErrorMessage, Field, buttonClass, primaryClass, cardClass } from '../shared/ApiUI'
import { CatalogModal } from '../shared/CatalogUI'
import { Textarea } from '../shared/WorkspaceUI'

/** `POST /offers`: a title and message put in every customer's inbox (and pushed to those with promotions on). */
export function Offers() {
  const [form, setForm] = useState({ title: '', body: '' })
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const title = form.title.trim(), body = form.body.trim()
  const send = async () => {
    setBusy(true); setError(null); setNotice('')
    try {
      const result = await tenant.post('offers', { title, body })
      const sent = result.data?.sent
      setNotice(typeof sent === 'number' ? `Offer sent to ${sent.toLocaleString()} customer${sent === 1 ? '' : 's'}.` : 'Offer sent.')
      setForm({ title: '', body: '' }); setConfirming(false)
    } catch (failure) { setError(failure); setConfirming(false) } finally { setBusy(false) }
  }
  return <section className={`${cardClass} module-section`} aria-label="Send an offer">
    <h2>Send an offer</h2>
    <p className="text-sm text-muted">The offer appears in every customer’s inbox in your app, and is pushed to phones of customers who have promotions switched on. You can send up to 5 offers an hour.</p>
    <ErrorMessage error={error} />
    {notice && <p role="status" className="catalog-notice">{notice}</p>}
    <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); setError(null); setNotice(''); if (title && body) setConfirming(true) }}>
      <fieldset disabled={busy} className="flex flex-col gap-4">
        <Field label="Title" name="title" value={form.title} maxLength={120} required placeholder="Weekend special: 20% off croissants" errors={error?.fieldErrors} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <Textarea label="Message" name="body" value={form.body} maxLength={500} required errors={error?.fieldErrors} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        <div className="flex items-center justify-between gap-3"><span className="text-xs text-muted">{form.body.length}/500</span><button className={primaryClass} disabled={!title || !body}>Review offer</button></div>
      </fieldset>
    </form>
    {confirming && <CatalogModal title="Send this offer to every customer?" busy={busy} onClose={() => setConfirming(false)}><div className="flex flex-col gap-4"><div className="rounded-xl border border-[#f0ece9] p-4"><strong>{title}</strong><p className="mt-1 whitespace-pre-wrap text-sm">{body}</p></div><p className="text-sm text-muted">This cannot be undone once sent.</p><div className="flex justify-end gap-2"><button type="button" className={buttonClass} disabled={busy} onClick={() => setConfirming(false)}>Keep editing</button><button type="button" className={primaryClass} disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send offer'}</button></div></div></CatalogModal>}
  </section>
}
