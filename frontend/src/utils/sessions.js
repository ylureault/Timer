/* Couleurs de la charte : assez distinctes pour se repérer d'un coup d'œil,
   assez denses pour porter du texte blanc. */
export const COULEURS = [
  '#1f3a8b', '#0e7490', '#15803d', '#a16207', '#c2410c', '#b91c5c', '#7c3aed', '#64748b',
]
export const COULEUR_PAUSE = '#94a3b8'
export const DUREES_RAPIDES = [5, 10, 15, 20, 30, 45]

export const couleurSuivante = (sessions) =>
  COULEURS[sessions.filter((s) => s.type !== 'pause').length % (COULEURS.length - 1)]

/* « Tour de table 15 », « Débat 1h30 », « Pause 10 min » : on tape comme on
   parle, la durée est extraite de la fin du texte. */
export const lireSaisie = (texte) => {
  const brut = texte.trim()
  let nom = brut
  let minutes = null
  const h = /^(.*?)[\s,]*\b(\d{1,2})\s*h\s*(\d{1,2})?\s*$/i.exec(brut)
  const m = /^(.*?)[\s,]+(\d{1,3})\s*(?:min(?:utes?)?|mn|m|['’])?\s*$/i.exec(brut)
    || /^()(\d{1,3})\s*(?:min(?:utes?)?|mn|m|['’])\s*$/i.exec(brut)
  if (h) { nom = h[1]; minutes = Number(h[2]) * 60 + Number(h[3] || 0) }
  else if (m) { nom = m[1]; minutes = Number(m[2]) }
  // « Pitch 2 » est un nom, pas une session de deux minutes : un petit nombre
  // sans unité reste dans le titre.
  if (m && !h && minutes < 5 && /\d$/.test(brut)) minutes = null
  if (!minutes) return { nom: brut, minutes: null, pause: estPause(brut) }
  return { nom: nom.trim(), minutes, pause: estPause(nom) }
}

const estPause = (nom) => /^(pause|déjeuner|dejeuner|repas)\b/i.test(nom.trim())

export const formatDuree = (secondes) => {
  const total = Math.round(secondes || 0)
  if (total < 60) return `${total} s`
  const min = Math.floor(total / 60)
  const reste = total % 60
  if (min < 60) return reste ? `${min} min ${String(reste).padStart(2, '0')}` : `${min} min`
  const h = Math.floor(min / 60)
  const r = min % 60
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`
}

/* Temps signé : au-delà de l'échéance on compte le dépassement (+2:14). */
export const formatTemps = (secondes) => {
  const s = Math.abs(Math.trunc(secondes))
  const corps = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  return secondes < 0 ? `+${corps}` : corps
}

export const formatHeure = (ms) =>
  ms ? new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—'

export const formatDerive = (sec) => {
  const m = Math.round(Math.abs(sec || 0) / 60)
  if (m < 1) return { texte: 'Dans les temps', etat: 'ok' }
  return sec > 0
    ? { texte: `${formatDuree(m * 60)} de retard`, etat: 'retard' }
    : { texte: `${formatDuree(m * 60)} d’avance`, etat: 'avance' }
}

/* Durée saisie à la main : « 5 », « 1:30 », « 1h15 », « 2,5 ». */
export const lireDuree = (texte) => {
  const t = String(texte).trim().replace(',', '.')
  let m = /^(\d{1,3}):(\d{2})$/.exec(t)
  if (m) return borner(Number(m[1]) * 60 + Number(m[2]))
  m = /^(\d{1,2})\s*h\s*(\d{1,2})?$/i.exec(t)
  if (m) return borner(Number(m[1]) * 3600 + Number(m[2] || 0) * 60)
  const n = parseFloat(t)
  return Number.isFinite(n) && n > 0 ? borner(Math.round(n * 60)) : null
}
export const borner = (s) => Math.max(10, Math.min(24 * 3600, s))
export const dureeEditable = (s) =>
  s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s / 60)

/* Espaces insécables du français : pas de « ? » ou de « : » seul en début de ligne. */
export const insecable = (t = '') =>
  t.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (min|h|s)\b/g, '$1\u00a0$2')
