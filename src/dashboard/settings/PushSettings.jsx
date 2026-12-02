import { useState } from 'react'
import { tenant, dateTime } from '../../lib/tenant'
import { useRemote } from '../../lib/useRemote'
import { ErrorMessage, buttonClass } from '../shared/ApiUI'
import { Skeleton } from '../shared/Skeleton'
import { SettingsToggle } from './SettingsToggle'

/**
 * Owner-only Firebase push setup (`/push`). The service account key is sent once, checked with Firebase by the
 * server and never shown again: after saving only the project, status and registered phone count are displayed.
 */
export function PushSettings() {
  const remote = useRemote(() => tenant.get('push'), [])
  const [override, setOverride] = useState(null)
  const [key, setKey] = useState('')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [message, setMessage] = useState('')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const push = override || remote.data?.data
  const act = async (action, done) => {
    setBusy(true); setError(null); setMessage('')
    try { const result = await action(); setOverride(result.data); done?.(result) } catch (failure) { setError(failure) } finally { setBusy(false) }
  }
  const readFile = async (file) => { if (file) setKey(await file.text()) }
  const save = () => {
    let serviceAccount = key.trim()
    try { serviceAccount = JSON.parse(serviceAccount) } catch { setError(Object.assign(new Error('That is not valid JSON. Paste the whole file Firebase gave you.'), { fieldErrors: {} })); return }
    act(() => tenant.put('push', { serviceAccount }), () => { setKey(''); setEditing(false); setMessage('Push notifications are set up. The key will not be shown again.') })
  }
  const status = !push?.configured ? 'Not set up' : push.working ? 'Working' : push.enabled ? 'Saved, not yet verified' : 'Switched off'
  return <section id="push-notifications" className="settings-card">
    <div className="settings-card-heading"><h2>Push Notifications</h2><p>Connect your app’s own Firebase project so customers get order updates and offers on their phones.</p></div>
    <ErrorMessage error={error || remote.error} />
    {message && <p role="status" className="catalog-notice">{message}</p>}
    {remote.loading && !push && <Skeleton variant="form" label="Loading push notifications" rows={3} fields={2} />}
    {push && <div className="settings-fields">
      <div className="settings-toggle-row"><div><strong>Status: {status}</strong><small>{push.configured ? `Firebase project ${push.projectId || '—'}${push.clientEmail ? ` · ${push.clientEmail}` : ''}${push.verifiedAt ? ` · checked ${dateTime(push.verifiedAt)}` : ''}` : 'No Firebase key saved yet.'}</small><small>{push.devices ?? 0} phone{push.devices === 1 ? '' : 's'} registered</small></div>{push.configured && <SettingsToggle checked={!!push.enabled} disabled={busy} ariaLabel="Send push notifications" onChange={(enabled) => act(() => tenant.patch('push', { enabled }), () => setMessage(enabled ? 'Push notifications switched on.' : 'Push notifications switched off.'))} />}</div>
      {(!push.configured || editing) ? <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-sm font-medium text-body"><span>Firebase service account file</span><textarea name="serviceAccount" rows={6} value={key} disabled={busy} spellCheck={false} autoComplete="off" placeholder='{ "type": "service_account", "project_id": "…", … }' aria-invalid={!!error?.fieldErrors?.serviceAccount} onChange={(e) => setKey(e.target.value)} className="w-full rounded-xl border border-[#e8e8e8] bg-white p-3 font-mono text-xs text-ink outline-none focus:border-brand" />{error?.fieldErrors?.serviceAccount && <span className="text-xs text-red-700">{error.fieldErrors.serviceAccount}</span>}</label>
        <label className="settings-hint">Or choose the file: <input type="file" accept="application/json,.json" disabled={busy} onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = '' }} /></label>
        <p className="settings-hint">In Firebase: Project settings → Service accounts → Generate new private key. The key is checked with Firebase (nothing is sent to customers) and stored locked.</p>
        <div className="flex gap-2"><button type="button" className="settings-secondary" disabled={busy || !key.trim()} onClick={save}>{busy ? 'Checking…' : 'Save key'}</button>{editing && <button type="button" className={buttonClass} disabled={busy} onClick={() => { setEditing(false); setKey(''); setError(null) }}>Cancel</button>}</div>
      </div> : <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} disabled={busy} onClick={() => { setEditing(true); setMessage('') }}>Replace key</button>
        {!confirmRemove ? <button type="button" className={buttonClass} disabled={busy} onClick={() => setConfirmRemove(true)}>Remove</button> : <><span className="settings-hint self-center">Customers will stop getting push notifications.</span><button type="button" className={buttonClass} disabled={busy} onClick={() => act(() => tenant.delete('push'), () => { setConfirmRemove(false); setMessage('Push notifications removed.') })}>Yes, remove</button><button type="button" className={buttonClass} disabled={busy} onClick={() => setConfirmRemove(false)}>Keep</button></>}
      </div>}
      <p className="settings-hint">Customers’ own notification switches in the app still apply.</p>
    </div>}
  </section>
}
