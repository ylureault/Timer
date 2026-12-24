import express from 'express';
import cors from 'cors';
import compression from 'compression';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';
import { randomBytes, randomInt } from 'crypto';
import db from './database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const WS_PORT = process.env.WS_PORT || 3001;

// Middleware
app.use(compression());
app.use(cors());
app.use(express.json({ limit: '200kb' }));

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  // Ces adresses contiennent un secret : elles ne doivent fuiter ni par
  // l'en-tête Referer, ni par un index de moteur de recherche.
  const aSecret = /^\/(edit|espace)\//.test(req.path) || 'espace' in req.query;
  res.setHeader('Referrer-Policy', aSecret ? 'no-referrer' : 'strict-origin-when-cross-origin');
  if (/^\/(edit|espace|timer|remote|api)\//.test(req.path)) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Serve static files from frontend build in production
const frontendDistPath = join(__dirname, '../frontend/dist');
if (existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath, {
    maxAge: '7d',
    etag: true,
    // /minuteur-atelier sert minuteur-atelier.html, sans slash final ni redirection
    extensions: ['html'],
    redirect: false,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      } else if (/[\\/]assets[\\/]/.test(filePath)) {
        // noms de fichiers hachés par Vite : le contenu ne change jamais
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    }
  }));
}

// ============================
// UTILITY FUNCTIONS
// ============================

const generateCode = () => `${randomInt(100, 1000)}-${randomInt(100, 1000)}`;

// Math.random() n'est pas cryptographiquement sûr : son état interne se
// reconstitue à partir de quelques sorties. Or ces jetons SONT le contrôle
// d'accès — un jeton devinable, c'est un déroulé modifiable par n'importe qui.
const genererCle = (octets) =>
  randomBytes(octets).toString('base64url').slice(0, Math.ceil((octets * 4) / 3));

const generateEditToken = () => genererCle(12);

// Clé d'espace : elle ouvre l'ensemble des timers d'un facilitateur.
// 32 octets, soit une chance sur 2^256 de tomber dessus au hasard.
const genererCleEspace = () => genererCle(32);

const trouverEspace = (cle) => db.prepare('SELECT * FROM espaces WHERE cle = ?').get(cle);

const toucherEspace = (id) =>
  db.prepare('UPDATE espaces SET last_activity = CURRENT_TIMESTAMP WHERE id = ?').run(id);

// Renvoie un temps SIGNÉ : négatif = dépassement. Un facilitateur doit savoir
// de combien il déborde, pas seulement que le temps est écoulé.
// L'enchaînement automatique (checkAutoAdvance) fait son propre calcul borné,
// il n'est pas affecté par ce signe.
const calculateTimeRemaining = (timerState, currentSession) => {
  if (!timerState || !currentSession) return 0;

  if (timerState.mode === 'pause' || timerState.mode === 'termine') {
    return timerState.temps_restant;
  }

  const elapsed = Math.floor((Date.now() - timerState.timestamp_dernier_update) / 1000);
  return timerState.temps_restant - elapsed;
};

// ============================
// PILOTAGE TEMPOREL GLOBAL
// ============================
// La dérive dit si l'animation est en avance ou en retard sur SON PLAN,
// toutes séquences confondues. Positif = retard.
//
// À chaque changement de séquence, le temps restant donne exactement ce que
// la séquence a coûté par rapport au prévu : +60 = terminée 1 min en avance
// (on gagne 60 s), -90 = 1 min 30 de dépassement (on perd 90 s).
const deriveApresTransition = (deriveActuelle, restantALaTransition) =>
  Math.round((deriveActuelle || 0) - restantALaTransition);

// Même calcul quand on saute à une session choisie, en avant ou en arrière :
// la dérive bouge d'autant que l'heure de fin.
const deriveApresSaut = (etat, sessions, cible) => {
  const courante = sessions[etat.session_en_cours];
  const jamaisLance = etat.mode === 'pause' && etat.session_en_cours === 0
    && etat.temps_restant === courante?.duree_secondes;
  if (jamaisLance || etat.mode === 'termine') return 0;
  const somme = (de) => sessions.slice(de).reduce((t, s) => t + s.duree_secondes, 0);
  const avant = calculateTimeRemaining(etat, courante) + somme(etat.session_en_cours + 1);
  return Math.round((etat.derive_secondes || 0) + somme(cible) - avant);
};

// Dérive telle qu'elle doit être AFFICHÉE : on compte immédiatement le
// dépassement en cours, sans attendre le passage à la séquence suivante.
const deriveVive = (timerState, restantActuel) =>
  Math.round((timerState.derive_secondes || 0) + Math.max(0, -restantActuel));

// Instant de fin projeté : maintenant + ce qui reste + les séquences à venir.
// À l'arrêt, le décompte ne court pas : la projection n'a pas de sens.
const finProjetee = (timerState, sessions, restantActuel) => {
  if (timerState.mode === 'termine') return null;
  const aVenir = sessions
    .slice(timerState.session_en_cours + 1)
    .reduce((total, s) => total + s.duree_secondes, 0);
  return Date.now() + (Math.max(0, restantActuel) + aVenir) * 1000;
};

const findTimerByCode = (code) => {
  return db.prepare('SELECT * FROM timers WHERE code = ?').get(code);
};

const updateLastActivity = (timerId) => {
  db.prepare('UPDATE timers SET last_activity = CURRENT_TIMESTAMP WHERE id = ?').run(timerId);
};

const lireSessions = (timerId) =>
  db.prepare('SELECT * FROM sessions WHERE timer_id = ? ORDER BY ordre, id').all(timerId);

const lireEtat = (timerId) =>
  db.prepare('SELECT * FROM timer_states WHERE timer_id = ?').get(timerId);

// ============================
// DÉROULÉ
// ============================

const MAX_SESSIONS = 100;
const DUREE_MAX = 24 * 3600;

const nettoyerNom = (nom, defaut, max = 80) =>
  (typeof nom === 'string' ? nom.trim().slice(0, max) : '') || defaut;

const nettoyerSession = (s = {}) => {
  const duree = Math.round(Number(s.duree_secondes));
  return {
    id: Number.isInteger(s.id) ? s.id : null,
    nom_session: nettoyerNom(s.nom_session, 'Session'),
    duree_secondes: Number.isFinite(duree) && duree > 0 ? Math.min(duree, DUREE_MAX) : 300,
    couleur: /^#[0-9a-f]{6}$/i.test(s.couleur || '') ? s.couleur : '#1f3a8b',
    type: s.type === 'pause' ? 'pause' : 'session',
  };
};

// Seule porte d'entrée pour modifier un déroulé (ajout, retouche, suppression,
// déplacement, import). Le principe : on peut tout changer pendant que ça
// tourne, la session en cours reste en cours. Elle est suivie par son id, pas
// par sa position, qui bouge dès qu'on insère quelque chose avant elle.
const appliquerDeroule = db.transaction((timerId, liste) => {
  const etat = lireEtat(timerId);
  const avant = lireSessions(timerId);
  const connus = new Set(avant.map((s) => s.id));

  const inserer = db.prepare(`
    INSERT INTO sessions (timer_id, ordre, nom_session, duree_secondes, couleur, type)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const modifier = db.prepare(`
    UPDATE sessions SET ordre = ?, nom_session = ?, duree_secondes = ?, couleur = ?, type = ?
    WHERE id = ?
  `);

  const gardes = new Set();
  liste.forEach((brute, i) => {
    const s = nettoyerSession(brute);
    if (s.id !== null && connus.has(s.id) && !gardes.has(s.id)) {
      gardes.add(s.id);
      modifier.run(i, s.nom_session, s.duree_secondes, s.couleur, s.type, s.id);
    } else {
      const r = inserer.run(timerId, i, s.nom_session, s.duree_secondes, s.couleur, s.type);
      gardes.add(Number(r.lastInsertRowid));
    }
  });
  const supprimer = db.prepare('DELETE FROM sessions WHERE id = ?');
  avant.forEach((s) => { if (!gardes.has(s.id)) supprimer.run(s.id); });

  const apres = lireSessions(timerId);
  if (!etat || apres.length === 0) return apres;

  const courante = avant[etat.session_en_cours];
  const poser = (index, restant, mode, instant) => db.prepare(`
    UPDATE timer_states
    SET session_en_cours = ?, temps_restant = ?, mode = ?, timestamp_dernier_update = ?
    WHERE timer_id = ?
  `).run(index, restant, mode, instant, timerId);

  // Jamais lancé : il n'y a rien à préserver, on se cale sur la première.
  const jamaisLance = etat.mode === 'pause' && etat.session_en_cours === 0
    && (!courante || etat.temps_restant === courante.duree_secondes);
  if (jamaisLance) {
    poser(0, apres[0].duree_secondes, 'pause', Date.now());
    return apres;
  }

  const index = courante ? apres.findIndex((s) => s.id === courante.id) : -1;

  if (index === -1) {
    // La session en cours a été supprimée : on se place sur celle qui a pris
    // sa place, à l'arrêt, pour que l'animateur reprenne la main.
    const cible = Math.min(etat.session_en_cours, apres.length - 1);
    poser(cible, apres[cible].duree_secondes, 'pause', Date.now());
  } else if (etat.mode === 'termine') {
    // Une session ajoutée après la fin relance le déroulé sur elle.
    if (index + 1 < apres.length) {
      poser(index + 1, apres[index + 1].duree_secondes, 'pause', Date.now());
    } else {
      poser(index, 0, 'termine', Date.now());
    }
  } else {
    // Allonger ou raccourcir la session en cours agit sur le temps qui reste,
    // sans toucher au temps déjà écoulé. L'horodatage n'est pas modifié : le
    // décompte continue sans le moindre à-coup.
    const delta = apres[index].duree_secondes - courante.duree_secondes;
    poser(index, etat.temps_restant + delta, etat.mode, etat.timestamp_dernier_update);
  }
  return apres;
});

// ============================
// TIMER CREATION (public, no auth)
// ============================

app.post('/api/timer/create', (req, res) => {
  try {
    const { name, sessions, auto_mode, espace_cle } = req.body;

    const nom = nettoyerNom(name, 'Mon timer', 120);

    if (!Array.isArray(sessions) || sessions.length === 0 || sessions.length > MAX_SESSIONS) {
      return res.status(400).json({ success: false, error: `Entre 1 et ${MAX_SESSIONS} sessions requises` });
    }

    // Generate unique code (up to 100 attempts)
    let code;
    let attempts = 0;
    while (attempts < 100) {
      code = generateCode();
      const existing = db.prepare('SELECT id FROM timers WHERE code = ?').get(code);
      if (!existing) break;
      attempts++;
    }
    if (attempts >= 100) {
      return res.status(500).json({ success: false, error: 'Impossible de générer un code unique' });
    }

    const editToken = generateEditToken();

    // Rattachement facultatif à un espace : une clé inconnue n'empêche pas
    // la création, le timer est simplement autonome.
    const espace = espace_cle ? trouverEspace(espace_cle) : null;
    if (espace) toucherEspace(espace.id);

    const result = db.prepare(`
      INSERT INTO timers (name, code, edit_token, espace_id)
      VALUES (?, ?, ?, ?)
    `).run(nom, code, editToken, espace ? espace.id : null);

    const timerId = result.lastInsertRowid;

    const enregistrees = appliquerDeroule(timerId, sessions.map((s) => ({ ...s, id: null })));

    // Initialize timer state
    const firstDuration = enregistrees[0].duree_secondes;
    // Thème posé explicitement : le DEFAULT du schéma ne s'applique pas aux
    // bases déjà créées (CREATE TABLE IF NOT EXISTS ne modifie rien), donc en
    // production les nouveaux timers hériteraient encore de l'ancien défaut.
    db.prepare(`
      INSERT INTO timer_states
        (timer_id, session_en_cours, temps_restant, mode, timestamp_dernier_update, auto_mode, theme)
      VALUES (?, 0, ?, 'pause', ?, ?, 'timetimer')
    `).run(timerId, firstDuration, Date.now(), auto_mode ? 1 : 0);

    res.json({
      success: true,
      code,
      edit_token: editToken
    });
  } catch (error) {
    console.error('Create timer error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

// ============================
// TIMER INFO (public)
// ============================

app.get('/api/timer/edit/:token', (req, res) => {
  try {
    const { token } = req.params;

    const timer = db.prepare('SELECT * FROM timers WHERE edit_token = ?').get(token);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    const sessions = db.prepare('SELECT * FROM sessions WHERE timer_id = ? ORDER BY ordre').all(timer.id);
    const state = db.prepare('SELECT * FROM timer_states WHERE timer_id = ?').get(timer.id);

    res.json({
      success: true,
      timer: {
        id: timer.id,
        name: timer.name,
        code: timer.code,
        edit_token: timer.edit_token,
        created_at: timer.created_at
      },
      sessions,
      state
    });
  } catch (error) {
    console.error('Get timer by edit token error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

app.put('/api/timer/edit/:token', (req, res) => {
  try {
    const { name, sessions, auto_mode } = req.body;
    const timer = db.prepare('SELECT * FROM timers WHERE edit_token = ?').get(req.params.token);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }
    if (sessions !== undefined
      && (!Array.isArray(sessions) || sessions.length === 0 || sessions.length > MAX_SESSIONS)) {
      return res.status(400).json({ success: false, error: `Entre 1 et ${MAX_SESSIONS} sessions requises` });
    }

    if (name !== undefined) {
      db.prepare('UPDATE timers SET name = ? WHERE id = ?')
        .run(nettoyerNom(name, timer.name, 120), timer.id);
    }
    if (sessions) appliquerDeroule(timer.id, sessions);
    if (auto_mode !== undefined) {
      db.prepare('UPDATE timer_states SET auto_mode = ? WHERE timer_id = ?')
        .run(auto_mode ? 1 : 0, timer.id);
    }

    repondreEtat(res, timer);
  } catch (error) {
    console.error('Update timer error:', error);
    res.status(500).json({ success: false, error: 'Enregistrement impossible' });
  }
});

app.get('/api/timer/:code', (req, res) => {
  try {
    const { code } = req.params;

    const timer = findTimerByCode(code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    const sessions = db.prepare('SELECT * FROM sessions WHERE timer_id = ? ORDER BY ordre').all(timer.id);
    const state = db.prepare('SELECT * FROM timer_states WHERE timer_id = ?').get(timer.id);

    res.json({
      success: true,
      timer: {
        id: timer.id,
        name: timer.name,
        code: timer.code,
        created_at: timer.created_at
      },
      sessions,
      state
    });
  } catch (error) {
    console.error('Get public timer error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

// ============================
// TIMER STATE (polling fallback)
// ============================

// Une seule fabrique d'état pour le REST, le WebSocket et les réponses aux
// commandes : les trois écrans voient forcément la même chose.
const construireEtat = (timer) => {
  const etat = lireEtat(timer.id);
  const sessions = lireSessions(timer.id);
  const base = { timer: { code: timer.code, name: timer.name }, sessions, total_sessions: sessions.length };

  if (!etat || sessions.length === 0) {
    return { ...base, mode: 'pause', session_en_cours: 0, temps_restant: 0, restant_ms: 0 };
  }

  const courante = sessions[etat.session_en_cours] || sessions[0];
  const restant = calculateTimeRemaining(etat, courante);
  const total = Math.max(courante.duree_secondes, etat.temps_restant, 1);

  return {
    ...base,
    mode: etat.mode,
    session_en_cours: etat.session_en_cours,
    temps_restant: restant,
    // À la milliseconde : l'écran et le téléphone changent de seconde ensemble.
    restant_ms: etat.mode === 'play'
      ? etat.temps_restant * 1000 - (Date.now() - etat.timestamp_dernier_update)
      : restant * 1000,
    effective_total: total,
    progress: Math.max(0, Math.min(1, 1 - restant / total)),
    current_session: courante,
    message_actuel: etat.message_actuel,
    message_timestamp: etat.message_timestamp,
    theme: etat.theme || 'timetimer',
    auto_mode: etat.auto_mode === 1,
    derive_secondes: deriveVive(etat, restant),
    fin_projetee: finProjetee(etat, sessions, restant),
    viewers: compterEcrans(timer.code),
  };
};

// Diffuse à tous les écrans et renvoie le nouvel état à celui qui a agi.
const repondreEtat = (res, timer, extra = {}) => {
  updateLastActivity(timer.id);
  broadcastTimerUpdate(timer.code);
  res.json({ success: true, ...extra, ...construireEtat(findTimerByCode(timer.code)) });
};

app.get('/api/timer/:code/state', (req, res) => {
  try {
    const timer = findTimerByCode(req.params.code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }
    updateLastActivity(timer.id);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, ...construireEtat(timer) });
  } catch (error) {
    console.error('Get state error:', error);
    res.status(500).json({ success: false, error: 'Lecture impossible' });
  }
});

// ============================
// TIMER CONTROL (all public, by code)
// ============================

app.post('/api/timer/:code/start', (req, res) => {
  try {
    const { code } = req.params;

    const timer = findTimerByCode(code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    const timerState = db.prepare('SELECT * FROM timer_states WHERE timer_id = ?').get(timer.id);
    const sessions = db.prepare('SELECT * FROM sessions WHERE timer_id = ? ORDER BY ordre').all(timer.id);

    if (sessions.length === 0) {
      return res.status(400).json({ success: false, error: 'Aucune session disponible' });
    }

    // On ne repart du début que si tout est terminé. Un temps restant à zéro
    // en pleine animation doit reprendre là où on en est.
    if (!timerState || timerState.mode === 'termine') {
      const firstSession = sessions[0];
      db.prepare(`
        UPDATE timer_states
        SET session_en_cours = 0, temps_restant = ?, mode = 'play', timestamp_dernier_update = ?, derive_secondes = 0
        WHERE timer_id = ?
      `).run(firstSession.duree_secondes, Date.now(), timer.id);
    } else if (timerState.mode !== 'play') {
      // Déjà lancé : réécrire l'horodatage rendrait le temps déjà écoulé.
      db.prepare(`
        UPDATE timer_states
        SET mode = 'play', timestamp_dernier_update = ?
        WHERE timer_id = ?
      `).run(Date.now(), timer.id);
    }

    repondreEtat(res, timer);
  } catch (error) {
    console.error('Start timer error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

app.post('/api/timer/:code/pause', (req, res) => {
  try {
    const { code } = req.params;

    const timer = findTimerByCode(code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    const timerState = db.prepare('SELECT * FROM timer_states WHERE timer_id = ?').get(timer.id);
    const sessions = db.prepare('SELECT * FROM sessions WHERE timer_id = ? ORDER BY ordre').all(timer.id);
    const currentSession = sessions[timerState.session_en_cours];

    if (timerState.mode === 'termine') return repondreEtat(res, timer);

    const actualRemaining = calculateTimeRemaining(timerState, currentSession);

    db.prepare(`
      UPDATE timer_states
      SET mode = 'pause', temps_restant = ?, timestamp_dernier_update = ?
      WHERE timer_id = ?
    `).run(actualRemaining, Date.now(), timer.id);

    repondreEtat(res, timer);
  } catch (error) {
    console.error('Pause timer error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

app.post('/api/timer/:code/next', (req, res) => {
  try {
    const { code } = req.params;

    const timer = findTimerByCode(code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    const timerState = db.prepare('SELECT * FROM timer_states WHERE timer_id = ?').get(timer.id);
    const sessions = db.prepare('SELECT * FROM sessions WHERE timer_id = ? ORDER BY ordre').all(timer.id);

    if (timerState.session_en_cours + 1 < sessions.length) {
      const nextSession = sessions[timerState.session_en_cours + 1];
      const restant = calculateTimeRemaining(timerState, sessions[timerState.session_en_cours]);
      const derive = deriveApresTransition(timerState.derive_secondes, restant);
      db.prepare(`
        UPDATE timer_states
        SET session_en_cours = ?, temps_restant = ?, mode = 'pause',
            timestamp_dernier_update = ?, derive_secondes = ?
        WHERE timer_id = ?
      `).run(timerState.session_en_cours + 1, nextSession.duree_secondes, Date.now(), derive, timer.id);

      repondreEtat(res, timer);
    } else {
      db.prepare(`
        UPDATE timer_states
        SET mode = 'termine', temps_restant = 0, timestamp_dernier_update = ?
        WHERE timer_id = ?
      `).run(Date.now(), timer.id);

      repondreEtat(res, timer, { completed: true });
    }
  } catch (error) {
    console.error('Next session error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

app.post('/api/timer/:code/previous', (req, res) => {
  try {
    const { code } = req.params;

    const timer = findTimerByCode(code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    const timerState = db.prepare('SELECT * FROM timer_states WHERE timer_id = ?').get(timer.id);
    const sessions = db.prepare('SELECT * FROM sessions WHERE timer_id = ? ORDER BY ordre').all(timer.id);

    if (timerState.session_en_cours > 0) {
      const prevSession = sessions[timerState.session_en_cours - 1];
      db.prepare(`
        UPDATE timer_states
        SET session_en_cours = ?, temps_restant = ?, mode = 'pause', timestamp_dernier_update = ?, derive_secondes = ?
        WHERE timer_id = ?
      `).run(timerState.session_en_cours - 1, prevSession.duree_secondes, Date.now(),
        deriveApresSaut(timerState, sessions, timerState.session_en_cours - 1), timer.id);

      repondreEtat(res, timer);
    } else {
      res.json({ success: false, error: 'Déjà à la première session' });
    }
  } catch (error) {
    console.error('Previous session error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

app.post('/api/timer/:code/reset', (req, res) => {
  try {
    const { code } = req.params;

    const timer = findTimerByCode(code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    const sessions = db.prepare('SELECT * FROM sessions WHERE timer_id = ? ORDER BY ordre').all(timer.id);

    db.prepare(`
      UPDATE timer_states
      SET session_en_cours = 0, temps_restant = ?, mode = 'pause', timestamp_dernier_update = ?, derive_secondes = 0
      WHERE timer_id = ?
    `).run(sessions[0]?.duree_secondes || 0, Date.now(), timer.id);

    repondreEtat(res, timer);
  } catch (error) {
    console.error('Reset timer error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

app.post('/api/timer/:code/addtime', (req, res) => {
  try {
    const { code } = req.params;
    const seconds = Math.round(Number(req.body.seconds)) || 0;

    const timer = findTimerByCode(code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    const timerState = db.prepare('SELECT * FROM timer_states WHERE timer_id = ?').get(timer.id);
    const sessions = db.prepare('SELECT * FROM sessions WHERE timer_id = ? ORDER BY ordre').all(timer.id);
    const currentSession = sessions[timerState.session_en_cours];

    const actualRemaining = calculateTimeRemaining(timerState, currentSession);
    // Ajouter du temps décale la fin d'autant : la dérive doit le dire tout de
    // suite, sinon l'écran affiche « dans les temps » alors qu'on finira plus tard.
    // Pas de borne à 0 : depuis -2 min, ajouter 1 min doit laisser -1 min
    // de dépassement, pas remettre le compteur à zéro.
    const newRemaining = actualRemaining + seconds;

    db.prepare(`
      UPDATE timer_states
      SET temps_restant = ?, timestamp_dernier_update = ?,
          derive_secondes = COALESCE(derive_secondes, 0) + ?
      WHERE timer_id = ?
    `).run(newRemaining, Date.now(), seconds, timer.id);

    repondreEtat(res, timer);
  } catch (error) {
    console.error('Add time error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

app.post('/api/timer/:code/goto', (req, res) => {
  try {
    const { code } = req.params;

    const timer = findTimerByCode(code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    const sessions = db.prepare('SELECT * FROM sessions WHERE timer_id = ? ORDER BY ordre').all(timer.id);

    const sessionIndex = req.body.sessionId !== undefined
      ? sessions.findIndex((s) => s.id === Number(req.body.sessionId))
      : parseInt(req.body.sessionIndex, 10);

    if (!(sessionIndex >= 0 && sessionIndex < sessions.length)) {
      return res.status(400).json({ success: false, error: 'Index de session invalide' });
    }

    const targetSession = sessions[sessionIndex];
    db.prepare(`
      UPDATE timer_states
      SET session_en_cours = ?, temps_restant = ?, mode = 'pause', timestamp_dernier_update = ?, derive_secondes = ?
      WHERE timer_id = ?
    `).run(sessionIndex, targetSession.duree_secondes, Date.now(),
      deriveApresSaut(lireEtat(timer.id), sessions, sessionIndex), timer.id);

    repondreEtat(res, timer);
  } catch (error) {
    console.error('Go to session error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

app.post('/api/timer/:code/message', (req, res) => {
  try {
    const { code } = req.params;
    const { message } = req.body;

    const timer = findTimerByCode(code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    db.prepare(`
      UPDATE timer_states
      SET message_actuel = ?, message_timestamp = ?
      WHERE timer_id = ?
    `).run(nettoyerNom(message, null, 200), message ? Date.now() : null, timer.id);

    repondreEtat(res, timer);
  } catch (error) {
    console.error('Message error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

// Fait sonner les écrans, là où le groupe se trouve, et pas seulement le
// téléphone de l'animateur.
app.post('/api/timer/:code/sonner', (req, res) => {
  const timer = findTimerByCode(req.params.code);
  if (!timer) return res.status(404).json({ success: false, error: 'Timer introuvable' });
  for (const ws of timerConnections.get(timer.code) || []) {
    if (!ws.estTelecommande && ws.readyState === ws.OPEN) ws.send('{"type":"sonner"}');
  }
  res.json({ success: true, ecrans: compterEcrans(timer.code) });
});

app.post('/api/timer/:code/theme', (req, res) => {
  try {
    const { code } = req.params;
    const { theme } = req.body;

    const validThemes = ['timetimer', 'jauge', 'luxe', 'aplat', 'aurora'];
    if (!validThemes.includes(theme)) {
      return res.status(400).json({
        success: false,
        error: `Thème invalide. Thèmes disponibles: ${validThemes.join(', ')}`,
      });
    }

    const timer = findTimerByCode(code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    db.prepare(`
      UPDATE timer_states SET theme = ? WHERE timer_id = ?
    `).run(theme, timer.id);

    repondreEtat(res, timer);
  } catch (error) {
    console.error('Theme error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

app.post('/api/timer/:code/auto-mode', (req, res) => {
  try {
    const { code } = req.params;
    const { auto_mode } = req.body;

    const timer = findTimerByCode(code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }

    db.prepare(`
      UPDATE timer_states SET auto_mode = ? WHERE timer_id = ?
    `).run(auto_mode ? 1 : 0, timer.id);

    repondreEtat(res, timer);
  } catch (error) {
    console.error('Auto mode error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

// ============================
// SESSION CRUD (live management from remote control)
// ============================

// « 3 » désigne une position, « id-128 » une session précise. L'id est à
// préférer : entre l'affichage de la liste et le clic, une autre télécommande a
// pu insérer quelque chose et décaler les positions.
const trouverIndex = (sessions, ref) => {
  const m = /^id-(\d+)$/.exec(ref);
  return m ? sessions.findIndex((s) => s.id === Number(m[1])) : parseInt(ref, 10);
};

const surDeroule = (action) => (req, res) => {
  try {
    const timer = findTimerByCode(req.params.code);
    if (!timer) {
      return res.status(404).json({ success: false, error: 'Timer introuvable' });
    }
    const sessions = lireSessions(timer.id);
    let index = null;
    if (req.params.ref !== undefined) {
      index = trouverIndex(sessions, req.params.ref);
      if (!(index >= 0 && index < sessions.length)) {
        return res.status(404).json({ success: false, error: 'Cette session n’existe plus' });
      }
    }
    const erreur = action(timer, sessions, index, req.body || {});
    if (erreur) return res.status(400).json({ success: false, error: erreur });
    repondreEtat(res, timer);
  } catch (error) {
    console.error('Deroule error:', error);
    res.status(500).json({ success: false, error: 'Modification impossible' });
  }
};

// position : 'suivante' (juste après la session en cours), un index, ou la fin.
app.post('/api/timer/:code/sessions', surDeroule((timer, sessions, _i, corps) => {
  if (sessions.length >= MAX_SESSIONS) return `${MAX_SESSIONS} sessions maximum`;
  let place = sessions.length;
  if (corps.position === 'suivante') place = (lireEtat(timer.id)?.session_en_cours ?? -1) + 1;
  else if (Number.isInteger(corps.position)) place = corps.position;
  place = Math.max(0, Math.min(sessions.length, place));

  const liste = [...sessions];
  liste.splice(place, 0, { ...nettoyerSession(corps), id: null });
  appliquerDeroule(timer.id, liste);
}));

app.put('/api/timer/:code/sessions/:ref', surDeroule((timer, sessions, index, corps) => {
  const { nom_session, duree_secondes, couleur, type } = corps;
  const liste = [...sessions];
  const s = liste[index];
  liste[index] = {
    ...s,
    nom_session: nettoyerNom(nom_session, s.nom_session),
    duree_secondes: duree_secondes ?? s.duree_secondes,
    couleur: couleur ?? s.couleur,
    type: type ?? s.type,
  };
  appliquerDeroule(timer.id, liste);
}));

app.post('/api/timer/:code/sessions/:ref/deplacer', surDeroule((timer, sessions, index, corps) => {
  const vers = Number(corps.vers);
  if (!Number.isInteger(vers) || vers < 0 || vers >= sessions.length) return 'Position invalide';
  const liste = [...sessions];
  const [s] = liste.splice(index, 1);
  liste.splice(vers, 0, s);
  appliquerDeroule(timer.id, liste);
}));

app.delete('/api/timer/:code/sessions/:ref', surDeroule((timer, sessions, index) => {
  if (sessions.length <= 1) return 'Il faut garder au moins une session';
  appliquerDeroule(timer.id, sessions.filter((_, i) => i !== index));
}));

// ============================
// LEGACY REDIRECT
// ============================

app.get('/api/salon/:code/state', (req, res) => {
  return res.redirect(307, `/api/timer/${req.params.code}/state`);
});

// ============================
// ESPACES — un lien secret, pas de compte
// ============================

app.post('/api/espace', (req, res) => {
  try {
    const nom = (req.body?.nom || '').toString().trim().slice(0, 80) || 'Mon espace';
    const cle = genererCleEspace();
    const r = db.prepare('INSERT INTO espaces (cle, nom) VALUES (?, ?)').run(cle, nom);
    res.json({ success: true, cle, nom, id: r.lastInsertRowid });
  } catch (error) {
    console.error('Create espace error:', error);
    res.status(500).json({ success: false, error: 'Création impossible' });
  }
});

app.get('/api/espace/:cle', (req, res) => {
  try {
    const espace = trouverEspace(req.params.cle);
    if (!espace) {
      return res.status(404).json({ success: false, error: 'Espace introuvable' });
    }
    toucherEspace(espace.id);

    const timers = db.prepare(`
      SELECT t.code, t.name, t.edit_token, t.created_at, t.last_activity,
             ts.mode, ts.session_en_cours, ts.derive_secondes,
             (SELECT COUNT(*) FROM sessions s WHERE s.timer_id = t.id) AS nb_sessions,
             (SELECT COALESCE(SUM(s.duree_secondes), 0) FROM sessions s WHERE s.timer_id = t.id) AS duree_totale
      FROM timers t
      LEFT JOIN timer_states ts ON ts.timer_id = t.id
      WHERE t.espace_id = ?
      ORDER BY t.created_at DESC
    `).all(espace.id);

    res.json({
      success: true,
      espace: { nom: espace.nom, cle: espace.cle, created_at: espace.created_at },
      timers,
    });
  } catch (error) {
    console.error('Get espace error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

app.put('/api/espace/:cle', (req, res) => {
  try {
    const espace = trouverEspace(req.params.cle);
    if (!espace) {
      return res.status(404).json({ success: false, error: 'Espace introuvable' });
    }
    const nom = (req.body?.nom || '').toString().trim().slice(0, 80);
    if (!nom) return res.status(400).json({ success: false, error: 'Nom requis' });
    db.prepare('UPDATE espaces SET nom = ?, last_activity = CURRENT_TIMESTAMP WHERE id = ?')
      .run(nom, espace.id);
    res.json({ success: true, nom });
  } catch (error) {
    console.error('Rename espace error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

// Annule un retrait. Un timer déjà rangé ailleurs n'est pas déplacé : son code
// est public, il ne doit pas suffire à le prendre dans l'espace d'un autre.
app.put('/api/espace/:cle/timer/:code', (req, res) => {
  const espace = trouverEspace(req.params.cle);
  if (!espace) return res.status(404).json({ success: false, error: 'Espace introuvable' });
  db.prepare('UPDATE timers SET espace_id = ? WHERE code = ? AND espace_id IS NULL')
    .run(espace.id, req.params.code);
  res.json({ success: true });
});

// Retire un timer de l'espace sans le supprimer : il reste joignable par code.
app.delete('/api/espace/:cle/timer/:code', (req, res) => {
  try {
    const espace = trouverEspace(req.params.cle);
    if (!espace) {
      return res.status(404).json({ success: false, error: 'Espace introuvable' });
    }
    db.prepare('UPDATE timers SET espace_id = NULL WHERE code = ? AND espace_id = ?')
      .run(req.params.code, espace.id);
    toucherEspace(espace.id);
    res.json({ success: true });
  } catch (error) {
    console.error('Detach timer error:', error);
    res.status(500).json({ success: false, error: 'Une erreur est survenue, réessayez' });
  }
});

// ============================
// STATISTIQUES LIVE
// ============================

// Un téléphone qui pilote n'est pas un écran : on ne compte que les affichages.
function compterEcrans(code) {
  let n = 0;
  for (const ws of timerConnections.get(code) || []) if (!ws.estTelecommande) n += 1;
  return n;
}

function countConnectedScreens() {
  let total = 0;
  for (const code of timerConnections.keys()) total += compterEcrans(code);
  return total;
}

app.get('/api/stats/live', (req, res) => {
  try {
    const timersTotal = db.prepare('SELECT COUNT(*) AS n FROM timers').get().n;
    const sessionsTotal = db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n;
    const dureeTotale = db.prepare('SELECT COALESCE(SUM(duree_secondes), 0) AS s FROM sessions').get().s;
    const enCours = db
      .prepare("SELECT COUNT(*) AS n FROM timer_states WHERE mode = 'play'").get().n;
    const actifs24h = db
      .prepare("SELECT COUNT(*) AS n FROM timers WHERE last_activity >= datetime('now', '-1 day')")
      .get().n;

    res.json({
      success: true,
      timers_en_cours: enCours,
      timers_actifs_24h: actifs24h,
      timers_total: timersTotal,
      sessions_total: sessionsTotal,
      minutes_orchestrees: Math.round(dureeTotale / 60),
      ecrans_connectes: countConnectedScreens(),
      timers_connectes: timerConnections.size,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error('Live stats error:', error);
    res.status(500).json({ success: false, error: 'Erreur statistiques' });
  }
});

// ============================
// HEALTH CHECK
// ============================

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '3.1.0', timestamp: Date.now() });
});

// ============================
// SPA FALLBACK
// ============================

app.use('/api', (req, res) => {
  res.status(404).json({ success: false, error: 'Route inconnue' });
});

if (existsSync(frontendDistPath)) {
  // app.html : la coquille des écrans applicatifs, sans le contenu
  // pré-rendu de l'accueil. Une adresse inconnue renvoie un vrai 404, pour ne
  // pas offrir de fausses pages aux moteurs.
  const coquille = ['app.html', 'index.html']
    .map((f) => join(frontendDistPath, f)).find((f) => existsSync(f));
  const ROUTES_APP = /^\/(create|(timer|remote|edit|espace)\/[^/]+)\/?$/;

  app.get('*', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    if (!ROUTES_APP.test(req.path)) {
      res.status(404);
      res.setHeader('X-Robots-Tag', 'noindex');
    }
    res.sendFile(coquille);
  });
}

// ============================
// WEBSOCKET SERVER
// ============================

const server = createServer(app);
const wss = new WebSocketServer({ port: WS_PORT });

// Store connections by timer code
const timerConnections = new Map();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://localhost:${WS_PORT}`);
  const timerCode = url.searchParams.get('code');

  if (!timerCode) {
    ws.close(1008, 'Timer code required');
    return;
  }

  ws.estTelecommande = url.searchParams.get('role') === 'remote';

  // Add to connections
  if (!timerConnections.has(timerCode)) {
    timerConnections.set(timerCode, new Set());
  }
  timerConnections.get(timerCode).add(ws);

  console.log(`WebSocket connected for timer: ${timerCode}`);

  // Send initial state, puis prévient les autres écrans du nouvel arrivant
  sendTimerState(ws, timerCode);
  broadcastTimerUpdate(timerCode);

  ws.on('close', () => {
    const connections = timerConnections.get(timerCode);
    if (connections) {
      connections.delete(ws);
      if (connections.size === 0) {
        timerConnections.delete(timerCode);
      }
    }
    // Met à jour le compteur d'écrans chez ceux qui restent
    broadcastTimerUpdate(timerCode);
    console.log(`WebSocket disconnected for timer: ${timerCode}`);
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

function sendTimerState(ws, code) {
  try {
    const timer = findTimerByCode(code);
    if (!timer || ws.readyState !== ws.OPEN) return;
    ws.send(JSON.stringify({ type: 'state', ...construireEtat(timer) }));
  } catch (error) {
    console.error('Send state error:', error);
  }
}

function broadcastTimerUpdate(code) {
  const connections = timerConnections.get(code);
  if (!connections) return;

  connections.forEach(ws => {
    sendTimerState(ws, code);
  });
}

// ============================
// AUTO-ADVANCE CHECK
// ============================

function checkAutoAdvance() {
  try {
    const runningTimers = db.prepare(`
      SELECT ts.*, t.code
      FROM timer_states ts
      JOIN timers t ON t.id = ts.timer_id
      WHERE ts.mode = 'play' AND ts.auto_mode = 1
    `).all();

    const now = Date.now();

    for (const timerState of runningTimers) {
      const elapsed = Math.floor((now - timerState.timestamp_dernier_update) / 1000);
      const actualRemaining = Math.max(0, timerState.temps_restant - elapsed);

      if (actualRemaining <= 0) {
        const sessions = db.prepare('SELECT * FROM sessions WHERE timer_id = ? ORDER BY ordre').all(timerState.timer_id);

        if (timerState.session_en_cours + 1 < sessions.length) {
          const nextSession = sessions[timerState.session_en_cours + 1];
          // En automatique la bascule se fait à 0 : la séquence a duré
          // exactement ce qui était prévu, la dérive ne bouge pas.
          db.prepare(`
            UPDATE timer_states
            SET session_en_cours = ?, temps_restant = ?, timestamp_dernier_update = ?
            WHERE timer_id = ?
          `).run(timerState.session_en_cours + 1, nextSession.duree_secondes, now, timerState.timer_id);

          console.log(`Auto-advance: Timer ${timerState.code} -> Session ${timerState.session_en_cours + 2}`);
          broadcastTimerUpdate(timerState.code);
        } else {
          db.prepare(`
            UPDATE timer_states SET mode = 'termine', temps_restant = 0 WHERE timer_id = ?
          `).run(timerState.timer_id);

          console.log(`Auto-advance: Timer ${timerState.code} -> Complete`);
          broadcastTimerUpdate(timerState.code);
        }
      }
    }
  } catch (error) {
    console.error('Auto-advance check error:', error);
  }
}

// Run auto-advance check every second
setInterval(checkAutoAdvance, 1000);

// ============================
// CLEANUP JOB (every hour, delete timers inactive > 7 days)
// ============================

function cleanupOldTimers() {
  try {
    // Les timers rangés dans un espace ne sont pas des brouillons : on vient
    // les rechercher des semaines plus tard. Seuls les timers autonomes
    // expirent à sept jours.
    const result = db.prepare(`
      DELETE FROM timers
      WHERE last_activity < datetime('now', '-7 days')
        AND espace_id IS NULL
    `).run();

    const espacesMorts = db.prepare(`
      DELETE FROM espaces WHERE last_activity < datetime('now', '-180 days')
    `).run();
    if (espacesMorts.changes > 0) {
      console.log(`Cleanup: deleted ${espacesMorts.changes} dormant espace(s)`);
    }

    if (result.changes > 0) {
      console.log(`Cleanup: deleted ${result.changes} inactive timer(s)`);
    }
  } catch (error) {
    console.error('Cleanup error:', error);
  }
}

// Run cleanup every hour
setInterval(cleanupOldTimers, 60 * 60 * 1000);

// Run cleanup once on startup
cleanupOldTimers();

// ============================
// START SERVER
// ============================

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Timer API running on http://0.0.0.0:${PORT}`);
  console.log(`WebSocket server running on ws://0.0.0.0:${WS_PORT}`);
  console.log(`Auto-advance check running every second`);
  console.log(`Cleanup job running every hour (removes timers inactive > 7 days)`);
});
