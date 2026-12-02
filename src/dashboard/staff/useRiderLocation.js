import { useEffect, useRef, useState } from 'react'
import { tenant } from '../../lib/tenant'

const INTERVAL_MS = 20000 // the API allows 30 reports a minute per rider; guide asks for one every 15 to 30 seconds

/**
 * While the rider has deliveries out, watch the phone's position and report it for each one with
 * `POST /deliveries/:id/location` every 20 seconds, so customers see the rider on the map with an ETA.
 * Returns a status for the screen: idle (nothing out), waiting, sharing, denied, unsupported or error.
 */
export function useRiderLocation(enabled) {
  const [status, setStatus] = useState('waiting')
  const position = useRef(null)
  const supported = typeof navigator !== 'undefined' && !!navigator.geolocation
  useEffect(() => {
    if (!enabled || !supported) return undefined
    let disposed = false
    const watch = navigator.geolocation.watchPosition(
      (next) => { position.current = { latitude: next.coords.latitude, longitude: next.coords.longitude } },
      (error) => { if (!disposed) setStatus(error.code === 1 ? 'denied' : 'error') },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 },
    )
    const report = async () => {
      if (disposed || !position.current || document.visibilityState === 'hidden') return
      try {
        const mine = await tenant.list('deliveries', { view: 'mine', page: 1, limit: 20 })
        const out = (mine.data || []).filter((delivery) => delivery.status === 'out_for_delivery')
        // A delivery that was just handed over answers 404/409: harmless, it simply stops being reported.
        await Promise.all(out.map((delivery) => tenant.post(`deliveries/${delivery.id}/location`, position.current).catch((error) => { if (![404, 409, 422].includes(error.status)) throw error })))
        if (!disposed) setStatus(out.length ? 'sharing' : 'idle')
      } catch (error) { if (!disposed) setStatus(error.status === 429 ? 'sharing' : 'error') }
    }
    const first = setTimeout(report, 3000)
    const timer = setInterval(report, INTERVAL_MS)
    return () => { disposed = true; clearTimeout(first); clearInterval(timer); navigator.geolocation.clearWatch(watch); position.current = null; setStatus('waiting') }
  }, [enabled, supported])
  return !enabled ? 'idle' : supported ? status : 'unsupported'
}

export const riderLocationLabel = {
  idle: '',
  waiting: 'Finding your location…',
  sharing: 'Sharing your location with customers',
  denied: 'Location is blocked. Allow location access so customers can follow their delivery.',
  unsupported: 'This device cannot share its location.',
  error: 'Your location could not be sent. It will retry automatically.',
}
