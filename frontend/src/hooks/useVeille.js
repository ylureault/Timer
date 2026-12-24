import { useEffect } from 'react'

/* Empêche l'écran de s'éteindre pendant l'animation, quand le navigateur le
   permet. Le verrou saute à chaque changement d'onglet : on le reprend. */
export default function useVeille(actif) {
  useEffect(() => {
    if (!actif || !navigator.wakeLock) return undefined
    let verrou = null
    let fini = false
    const prendre = async () => {
      try {
        const v = await navigator.wakeLock.request('screen')
        if (fini) v.release()
        else verrou = v
      } catch { /* refusé : batterie faible, onglet caché */ }
    }
    const visible = () => { if (!document.hidden) prendre() }
    prendre()
    document.addEventListener('visibilitychange', visible)
    return () => {
      fini = true
      document.removeEventListener('visibilitychange', visible)
      verrou?.release().catch(() => {})
    }
  }, [actif])
}
