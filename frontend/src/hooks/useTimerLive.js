import { useCallback, useEffect, useRef, useState } from 'react'

const urlWs = () => {
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL
  const p = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${p}//${window.location.host}/ws`
}

/* L'état partagé d'un timer : WebSocket d'abord, interrogation régulière en
   repli. Le même code sert l'écran, le téléphone et la page de modification,
   donc ils affichent la même seconde. */
export function useTimerLive(code, role = 'ecran', surSonner) {
  const sonner = useRef(surSonner)
  sonner.current = surSonner
  const [etat, setEtat] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [enLigne, setEnLigne] = useState(true)
  const [restant, setRestant] = useState(0)
  const echeance = useRef(0)
  const echecs = useRef(0)

  const appliquer = useCallback((d) => {
    const ms = d.restant_ms ?? d.temps_restant * 1000
    // On retient l'instant de fin plutôt qu'un compteur qu'on décrémente :
    // un onglet mis en veille par le navigateur ne prend aucun retard.
    echeance.current = performance.now() + ms
    setRestant(Math.ceil(ms / 1000))
    setEtat(d)
    setErreur(null)
    setEnLigne(true)
    echecs.current = 0
  }, [])

  const lire = useCallback(async () => {
    try {
      const r = await fetch(`/api/timer/${code}/state`)
      const d = await r.json()
      if (d.success) appliquer(d)
      else if (r.status === 404) setErreur('introuvable')
    } catch {
      echecs.current += 1
      if (echecs.current >= 2) setEnLigne(false)
    }
  }, [code, appliquer])

  useEffect(() => {
    if (!code) return undefined
    let ferme = false
    let ws = null
    let sondage = null
    let reprise = null

    const sonder = () => { if (!sondage) sondage = setInterval(lire, 1000) }
    const cesser = () => { clearInterval(sondage); sondage = null }

    const connecter = () => {
      if (ferme) return
      try {
        ws = new WebSocket(`${urlWs()}?code=${encodeURIComponent(code)}&role=${role}`)
        ws.onopen = cesser
        ws.onmessage = (e) => {
          try {
            const d = JSON.parse(e.data)
            if (d.type === 'state') appliquer(d)
            else if (d.type === 'sonner') sonner.current?.()
          } catch { /* message illisible */ }
        }
        ws.onclose = () => {
          if (ferme) return
          sonder()
          reprise = setTimeout(connecter, 4000)
        }
      } catch { sonder() }
    }

    lire()
    connecter()
    const repli = setTimeout(() => { if (ws?.readyState !== 1) sonder() }, 1500)
    const recalage = setInterval(lire, 15000)
    const visible = () => { if (!document.hidden) lire() }
    document.addEventListener('visibilitychange', visible)

    return () => {
      ferme = true
      cesser()
      clearTimeout(reprise)
      clearTimeout(repli)
      clearInterval(recalage)
      document.removeEventListener('visibilitychange', visible)
      ws?.close()
    }
  }, [code, role, lire, appliquer])

  useEffect(() => {
    if (etat?.mode !== 'play') return undefined
    const id = setInterval(
      () => setRestant(Math.ceil((echeance.current - performance.now()) / 1000)), 200)
    return () => clearInterval(id)
  }, [etat?.mode])

  /* Envoie une commande. La réponse contient le nouvel état : l'écran qui agit
     se met à jour sans attendre un aller-retour de plus. */
  const envoyer = useCallback(async (methode, chemin, corps) => {
    const r = await fetch(`/api/timer/${code}/${chemin}`, {
      method: methode,
      headers: { 'Content-Type': 'application/json' },
      body: corps ? JSON.stringify(corps) : undefined,
    })
    const d = await r.json().catch(() => ({}))
    if (!d.success) throw new Error(d.error || 'Action impossible, réessayez')
    if (d.sessions) appliquer(d)
    return d
  }, [code, appliquer])

  return { etat, restant, erreur, enLigne, envoyer, appliquer }
}

/* Les opérations sur le déroulé, avec annulation après suppression. */
export function useDeroule({ etat, envoyer, dire }) {
  const tenter = async (f, message) => {
    try {
      await f()
      if (message) dire(message)
      return true
    } catch (e) {
      dire(e.message === 'Failed to fetch' ? 'Connexion perdue, réessayez' : e.message, { erreur: true })
      return false
    }
  }
  return {
    ajouter: (s, position) => tenter(() => envoyer('POST', 'sessions', { ...s, position }), `« ${s.nom_session} » ajoutée`),
    modifier: (id, patch) => tenter(() => envoyer('PUT', `sessions/id-${id}`, patch)),
    deplacer: (id, vers) => tenter(() => envoyer('POST', `sessions/id-${id}/deplacer`, { vers })),
    aller: (id) => tenter(() => envoyer('POST', 'goto', { sessionId: id })),
    supprimer: async (id) => {
      const place = etat.sessions.findIndex((s) => s.id === id)
      const { nom_session, duree_secondes, couleur, type } = etat.sessions[place]
      const ok = await tenter(() => envoyer('DELETE', `sessions/id-${id}`))
      if (ok) {
        dire(`« ${nom_session} » supprimée`, {
          action: 'Annuler',
          surAction: () => tenter(() => envoyer('POST', 'sessions', {
            nom_session, duree_secondes, couleur, type, position: place,
          }), 'Session rétablie'),
        })
      }
    },
    tenter,
  }
}
