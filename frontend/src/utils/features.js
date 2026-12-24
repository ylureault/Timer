// ============================================
// MODÈLES PRÊTS À L'EMPLOI
// ============================================

export const SESSION_TEMPLATES = {
  atelier: {
    name: 'Atelier de co-construction',
    resume: '2 h 15 · divergence puis convergence',
    sessions: [
      { nom_session: 'Cadrage et règles du jeu', duree_minutes: 10, couleur: '#1f3a8b', type: 'session' },
      { nom_session: 'Divergence : idéation', duree_minutes: 30, couleur: '#2a4db3', type: 'session' },
      { nom_session: 'Pause', duree_minutes: 10, couleur: '#94a3b8', type: 'pause' },
      { nom_session: 'Regroupement des idées', duree_minutes: 25, couleur: '#0e7490', type: 'session' },
      { nom_session: 'Convergence : priorisation', duree_minutes: 30, couleur: '#15803d', type: 'session' },
      { nom_session: 'Plan d’action', duree_minutes: 20, couleur: '#a16207', type: 'session' },
      { nom_session: 'Clôture et météo', duree_minutes: 10, couleur: '#7c3aed', type: 'session' },
    ],
  },
  formationJournee: {
    name: 'Journée de formation',
    resume: '6 h · apports, pratique et pauses',
    sessions: [
      { nom_session: 'Accueil et objectifs', duree_minutes: 20, couleur: '#1f3a8b', type: 'session' },
      { nom_session: 'Apport 1', duree_minutes: 50, couleur: '#2a4db3', type: 'session' },
      { nom_session: 'Pause', duree_minutes: 15, couleur: '#94a3b8', type: 'pause' },
      { nom_session: 'Mise en pratique', duree_minutes: 60, couleur: '#15803d', type: 'session' },
      { nom_session: 'Déjeuner', duree_minutes: 60, couleur: '#94a3b8', type: 'pause' },
      { nom_session: 'Apport 2', duree_minutes: 45, couleur: '#0e7490', type: 'session' },
      { nom_session: 'Pause', duree_minutes: 15, couleur: '#94a3b8', type: 'pause' },
      { nom_session: 'Atelier appliqué', duree_minutes: 75, couleur: '#a16207', type: 'session' },
      { nom_session: 'Synthèse et évaluation', duree_minutes: 20, couleur: '#7c3aed', type: 'session' },
    ],
  },
  codir: {
    name: 'Comité de direction',
    resume: '2 h · ordre du jour tenu',
    sessions: [
      { nom_session: 'Tour de table', duree_minutes: 15, couleur: '#1f3a8b', type: 'session' },
      { nom_session: 'Indicateurs', duree_minutes: 20, couleur: '#2a4db3', type: 'session' },
      { nom_session: 'Sujet de fond 1', duree_minutes: 30, couleur: '#0e7490', type: 'session' },
      { nom_session: 'Pause', duree_minutes: 10, couleur: '#94a3b8', type: 'pause' },
      { nom_session: 'Sujet de fond 2', duree_minutes: 30, couleur: '#15803d', type: 'session' },
      { nom_session: 'Décisions et qui fait quoi', duree_minutes: 15, couleur: '#a16207', type: 'session' },
    ],
  },
  seminaire: {
    name: 'Séminaire d’équipe',
    resume: '2 h 45 · collectif et projection',
    sessions: [
      { nom_session: 'Brise-glace', duree_minutes: 15, couleur: '#7c3aed', type: 'session' },
      { nom_session: 'Où en sommes-nous ?', duree_minutes: 35, couleur: '#1f3a8b', type: 'session' },
      { nom_session: 'Pause', duree_minutes: 15, couleur: '#94a3b8', type: 'pause' },
      { nom_session: 'Futur désiré', duree_minutes: 45, couleur: '#0e7490', type: 'session' },
      { nom_session: 'Chemin et engagements', duree_minutes: 40, couleur: '#15803d', type: 'session' },
      { nom_session: 'Clôture', duree_minutes: 15, couleur: '#a16207', type: 'session' },
    ],
  },
  pitchs: {
    name: 'Pitchs et soutenances',
    resume: '1 h · temps égal pour chacun',
    sessions: [
      { nom_session: 'Cadrage du jury', duree_minutes: 10, couleur: '#1f3a8b', type: 'session' },
      { nom_session: 'Pitch 1', duree_minutes: 5, couleur: '#2a4db3', type: 'session' },
      { nom_session: 'Questions 1', duree_minutes: 5, couleur: '#94a3b8', type: 'session' },
      { nom_session: 'Pitch 2', duree_minutes: 5, couleur: '#2a4db3', type: 'session' },
      { nom_session: 'Questions 2', duree_minutes: 5, couleur: '#94a3b8', type: 'session' },
      { nom_session: 'Pitch 3', duree_minutes: 5, couleur: '#2a4db3', type: 'session' },
      { nom_session: 'Questions 3', duree_minutes: 5, couleur: '#94a3b8', type: 'session' },
      { nom_session: 'Délibération', duree_minutes: 20, couleur: '#15803d', type: 'session' },
    ],
  },
  focus: {
    name: 'Temps de travail concentré',
    resume: '2 h 15 · quatre blocs',
    sessions: [
      { nom_session: 'Bloc de concentration 1', duree_minutes: 25, couleur: '#1f3a8b', type: 'session' },
      { nom_session: 'Pause', duree_minutes: 5, couleur: '#94a3b8', type: 'pause' },
      { nom_session: 'Bloc de concentration 2', duree_minutes: 25, couleur: '#1f3a8b', type: 'session' },
      { nom_session: 'Pause', duree_minutes: 5, couleur: '#94a3b8', type: 'pause' },
      { nom_session: 'Bloc de concentration 3', duree_minutes: 25, couleur: '#1f3a8b', type: 'session' },
      { nom_session: 'Pause', duree_minutes: 5, couleur: '#94a3b8', type: 'pause' },
      { nom_session: 'Bloc de concentration 4', duree_minutes: 25, couleur: '#1f3a8b', type: 'session' },
      { nom_session: 'Pause longue', duree_minutes: 20, couleur: '#15803d', type: 'pause' },
    ],
  },
}

// ============================================
// MODÈLES PERSONNELS — enregistrés sur l'appareil
// Aucun compte : on garde les déroulés dans le navigateur du
// facilitateur, qui les retrouve d'une séance à l'autre.
// ============================================

const CLE_MODELES = 'timer_mes_modeles'

export const getMesModeles = () => {
  try {
    const brut = localStorage.getItem(CLE_MODELES)
    const liste = brut ? JSON.parse(brut) : []
    return Array.isArray(liste) ? liste : []
  } catch {
    return []
  }
}

export const saveMonModele = (nom, sessions) => {
  const titre = (nom || '').trim() || 'Déroulé sans titre'
  const modele = {
    id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    nom: titre,
    enregistre_le: new Date().toISOString(),
    sessions: sessions.map((s) => ({
      nom_session: s.nom_session,
      duree_minutes: s.duree_secondes / 60,
      couleur: s.couleur,
      type: s.type,
    })),
  }
  try {
    const liste = getMesModeles()
    // un même nom écrase l'ancien plutôt que d'empiler les doublons
    const sansDoublon = liste.filter((m) => m.nom !== titre)
    localStorage.setItem(CLE_MODELES, JSON.stringify([modele, ...sansDoublon].slice(0, 30)))
    return modele
  } catch {
    return null
  }
}

export const deleteMonModele = (id) => {
  try {
    localStorage.setItem(CLE_MODELES, JSON.stringify(getMesModeles().filter((m) => m.id !== id)))
    return true
  } catch {
    return false
  }
}

// ============================================
// EXPORT / IMPORT
// ============================================

export const exportSalonConfig = (salonName, sessions) => {
  const config = {
    version: '1.0',
    name: salonName,
    created_at: new Date().toISOString(),
    sessions: sessions.map(s => ({
      nom_session: s.nom_session,
      duree_minutes: s.duree_secondes / 60,
      couleur: s.couleur,
      type: s.type
    }))
  }

  const dataStr = JSON.stringify(config, null, 2)
  const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr)
  const exportFileDefaultName = `deroule-${salonName.replace(/\s+/g, '-')}.json`

  const linkElement = document.createElement('a')
  linkElement.setAttribute('href', dataUri)
  linkElement.setAttribute('download', exportFileDefaultName)
  linkElement.click()
}

export const importSalonConfig = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const config = JSON.parse(e.target.result)
        if (!config.sessions || !Array.isArray(config.sessions)) {
          throw new Error('Format de fichier invalide')
        }
        resolve(config)
      } catch (error) {
        reject(error)
      }
    }
    reader.onerror = reject
    reader.readAsText(file)
  })
}

// ============================================
// NOTES
// ============================================

export const saveSessionNotes = (code, sessionId, notes) => {
  try { localStorage.setItem(`notes_${code}_${sessionId}`, notes) } catch { /* stockage plein */ }
}

export const getSessionNotes = (code, sessionId) => {
  try { return localStorage.getItem(`notes_${code}_${sessionId}`) || '' } catch { return '' }
}

// ============================================
// MES TIMERS — retrouver ce qu'on a créé
// Sans compte, le code est la seule clé. S'il est perdu, le timer l'est
// aussi. On garde donc la trace des créations sur l'appareil.
// ============================================

const CLE_TIMERS = 'timer_history'

export const getMesTimers = () => {
  try {
    const liste = JSON.parse(localStorage.getItem(CLE_TIMERS) || '[]')
    return Array.isArray(liste) ? liste.filter((t) => t && t.code) : []
  } catch {
    return []
  }
}

export const oublierTimer = (code) => {
  try {
    const reste = getMesTimers().filter((t) => t.code !== code)
    localStorage.setItem(CLE_TIMERS, JSON.stringify(reste))
    return reste
  } catch {
    return getMesTimers()
  }
}

// ============================================
// MES ESPACES — les liens secrets gardés sur l'appareil
// ============================================

const CLE_ESPACES = 'timer_mes_espaces'

export const getMesEspaces = () => {
  try {
    const l = JSON.parse(localStorage.getItem(CLE_ESPACES) || '[]')
    return Array.isArray(l) ? l.filter((e) => e && e.cle) : []
  } catch {
    return []
  }
}

export const oublierEspace = (cle) => {
  try {
    localStorage.setItem(CLE_ESPACES, JSON.stringify(getMesEspaces().filter((e) => e.cle !== cle)))
  } catch { /* stockage indisponible */ }
}

export const memoriserEspace = (cle, nom) => {
  try {
    const liste = getMesEspaces().filter((e) => e.cle !== cle)
    const maj = [{ cle, nom, vu_le: new Date().toISOString() }, ...liste].slice(0, 12)
    localStorage.setItem(CLE_ESPACES, JSON.stringify(maj))
    return maj
  } catch {
    return getMesEspaces()
  }
}

// ============================================
// BROUILLON — un déroulé commencé n'est jamais perdu
// ============================================

const CLE_BROUILLON = 'timer_brouillon'

export const getBrouillon = () => {
  try {
    const b = JSON.parse(localStorage.getItem(CLE_BROUILLON) || 'null')
    return b && Array.isArray(b.sessions) && b.sessions.length ? b : null
  } catch {
    return null
  }
}

export const saveBrouillon = (b) => {
  try {
    if (b?.sessions?.length) localStorage.setItem(CLE_BROUILLON, JSON.stringify(b))
    else localStorage.removeItem(CLE_BROUILLON)
  } catch { /* stockage indisponible */ }
}

export const memoriserTimer = ({ code, edit_token, name, sessions_count }) => {
  try {
    const reste = getMesTimers().filter((t) => t.code !== code)
    localStorage.setItem(CLE_TIMERS, JSON.stringify([
      { code, edit_token, name, sessions_count, created_at: new Date().toISOString() }, ...reste,
    ].slice(0, 20)))
  } catch { /* stockage indisponible */ }
}

export const depuisModele = (sessions) => sessions.map((s, i) => ({
  id: `m${Date.now()}_${i}`,
  nom_session: s.nom_session || `Session ${i + 1}`,
  duree_secondes: Math.max(10, Math.round((Number(s.duree_minutes) || 5) * 60)),
  couleur: /^#[0-9a-f]{6}$/i.test(s.couleur || '') ? s.couleur : '#1f3a8b',
  type: s.type === 'pause' ? 'pause' : 'session',
}))
