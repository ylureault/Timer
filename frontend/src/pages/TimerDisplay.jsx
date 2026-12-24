import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Icone from '../components/Icones';
import QrCode from '../components/QrCode';
import SessionsEditor from '../components/SessionsEditor';
import { useToast } from '../components/Toast';
import useHead from '../hooks/useHead';
import { useDeroule, useTimerLive } from '../hooks/useTimerLive';
import useVeille from '../hooks/useVeille';
import { bip, carillon, cloche } from '../utils/sons';
import { formatDuree, formatHeure, formatTemps, insecable } from '../utils/sessions';
import '../styles/TimerDisplay.css';

const THEMES = ['timetimer', 'jauge', 'luxe', 'aplat', 'aurora'];

// ============================================================
// THEME RENDERERS — each receives { time, progress, state, currentSession, sessionColor }
// progress: 1 = full time remaining, 0 = time over
// ============================================================

const StatusLabel = ({ mode }) => {
  if (mode === 'play') return <span className="td-status td-status-play">En cours</span>;
  if (mode === 'pause') return <span className="td-status td-status-pause">En pause</span>;
  if (mode === 'termine') return <span className="td-status td-status-done">Terminé</span>;
  return <span className="td-status">Prêt</span>;
};

// --- Luxe : elegant circular watch, dark premium ---
const LuxeTimer = ({ time, progress, state, currentSession, sessionColor }) => {
  const size = 460;
  const stroke = 10;
  const r = (size - stroke) / 2 - 18;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - progress);

  // minute ticks
  const ticks = [];
  for (let i = 0; i < 60; i++) {
    const angle = (i * 6 - 90) * (Math.PI / 180);
    const major = i % 5 === 0;
    const inner = major ? r + 4 : r + 8;
    const outer = r + 14;
    ticks.push(
      <line
        key={i}
        x1={size / 2 + inner * Math.cos(angle)}
        y1={size / 2 + inner * Math.sin(angle)}
        x2={size / 2 + outer * Math.cos(angle)}
        y2={size / 2 + outer * Math.sin(angle)}
        stroke={major ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.15)'}
        strokeWidth={major ? 2 : 1}
      />
    );
  }

  return (
    <div className="luxe-wrap">
      <div className="luxe-ring anim-breathe" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="luxe-svg">
          {ticks}
          <circle cx={size / 2} cy={size / 2} r={r} fill="none"
            stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
          <motion.circle
            cx={size / 2} cy={size / 2} r={r} fill="none"
            stroke={sessionColor} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={c}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.6, ease: 'linear' }}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ filter: `drop-shadow(0 0 12px color-mix(in srgb, ${sessionColor} 50%, transparent))` }}
          />
        </svg>
        <div className="luxe-center">
          <div className="luxe-time">{time.display}</div>
          <StatusLabel mode={state?.mode} />
        </div>
      </div>
    </div>
  );
};

// --- Aplat : flat, light, ultra minimal ---
const AplatTimer = ({ time, progress, state, currentSession, sessionColor }) => (
  <div className="aplat-wrap">
    <div className="aplat-time" style={{ color: sessionColor }}>{time.display}</div>
    <div className="aplat-bar-track">
      <motion.div
        className="aplat-bar-fill"
        style={{ background: sessionColor }}
        animate={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }}
        transition={{ duration: 0.6, ease: 'linear' }}
      />
    </div>
    <StatusLabel mode={state?.mode} />
  </div>
);

// --- Aurora : radial colorful glow ---
const AuroraTimer = ({ time, progress, state, currentSession, sessionColor }) => (
  <div className="aurora-wrap">
    <motion.div
      className="aurora-orb"
      style={{
        background: `radial-gradient(circle at 50% 50%, color-mix(in srgb, ${sessionColor} 75%, transparent) 0%, color-mix(in srgb, ${sessionColor} 30%, transparent) 35%, transparent 70%)`,
      }}
      animate={{ scale: state?.mode === 'play' ? [1, 1.06, 1] : 1, opacity: [0.85, 1, 0.85] }}
      transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
    />
    <div className="aurora-center">
      <div className="aurora-time">{time.display}</div>
      <StatusLabel mode={state?.mode} />
    </div>
  </div>
);

// ============================================================
// PROGRESSION VERT -> ORANGE -> ROUGE
// `reste` = fraction de temps restante (1 = tout le temps, 0 = échéance).
// Interpolation continue plutôt que trois paliers : le glissement de
// couleur est lui-même une information sur le temps qui passe.
// ============================================================
const urgencyColor = (reste, { vif = false } = {}) => {
  const r = Math.max(0, Math.min(1, reste));
  let teinte;
  if (r > 0.5) {
    const t = (r - 0.5) / 0.5;        // 1 au départ -> 0 à mi-parcours
    teinte = 32 + (142 - 32) * t;     // vert -> orange
  } else {
    const t = r / 0.5;                // 1 à mi-parcours -> 0 à l'échéance
    teinte = 32 * t;                  // orange -> rouge
  }
  // Les jaunes et les orangés virent au brun s'ils sont aussi sombres que le
  // vert ou le rouge : on les éclaircit au milieu du parcours.
  const milieu = Math.max(0, 1 - Math.abs(r - 0.55) / 0.45);
  const sat = (vif ? 68 : 62) + 20 * milieu;
  const lum = (vif ? 41 : 40) + 8 * milieu;
  return `hsl(${teinte.toFixed(1)} ${sat}% ${lum}%)`;
};

// Secteur circulaire partant de midi, sens horaire.
const sectorPath = (cx, cy, r, frac) => {
  if (frac <= 0) return '';
  if (frac >= 0.9999) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
  }
  const a = frac * 2 * Math.PI;
  const x = cx + r * Math.sin(a);
  const y = cy - r * Math.cos(a);
  return `M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 ${frac > 0.5 ? 1 : 0} 1 ${x} ${y} Z`;
};

// --- Time Timer : réplique du cadran physique, disque qui se résorbe ---
const TimeTimerDisplay = ({ time, progress, state }) => {
  const size = 460;
  const c = size / 2;
  const rDial = 196;
  const couleur = urgencyColor(progress, { vif: true });

  // Graduations posées SUR le cadran (et dessinées après le secteur), sinon
  // la lunette les recouvre et elles disparaissent sous la couleur.
  const ticks = [];
  for (let i = 0; i < 60; i++) {
    const ang = (i * 6 - 90) * (Math.PI / 180);
    const majeur = i % 5 === 0;
    const r1 = rDial - (majeur ? 26 : 15);
    const r2 = rDial - 3;
    ticks.push(
      <line
        key={i}
        x1={c + r1 * Math.cos(ang)} y1={c + r1 * Math.sin(ang)}
        x2={c + r2 * Math.cos(ang)} y2={c + r2 * Math.sin(ang)}
        className={majeur ? 'tt-tick tt-tick-major' : 'tt-tick'}
      />
    );
  }

  return (
    <div className="tt-wrap">
      <div className="tt-dial">
        <svg viewBox={`0 0 ${size} ${size}`} className="tt-svg">
          <circle cx={c} cy={c} r={rDial + 22} className="tt-bezel" />
          <circle cx={c} cy={c} r={rDial} className="tt-face" />
          <motion.path
            d={sectorPath(c, c, rDial, Math.max(0, Math.min(1, progress)))}
            fill={couleur}
            initial={false}
            animate={{ opacity: 1 }}
            style={{ transition: 'fill .9s linear' }}
          />
          {ticks}
          <circle cx={c} cy={c} r={12} className="tt-hub" />
        </svg>
      </div>
      {/* Frère du cadran, pas enfant : .tt-dial a un ratio fixe, un enfant
          en déborderait et recouvrirait la ligne « Ensuite ». */}
      <div className="tt-readout">
        <div className="tt-time">{time.display}</div>
        <StatusLabel mode={state?.mode} />
      </div>
    </div>
  );
};

// --- Jauge plein écran : le fond lui-même se vide ---
const JaugeDisplay = ({ time, state }) => (
  // Chiffres blancs : ils traversent la limite entre la zone colorée et le
  // fond sombre, aucune couleur de texte ne serait lisible sur les deux.
  <div className="jauge-wrap">
    <div className="jauge-time">{time.display}</div>
    <StatusLabel mode={state?.mode} />
  </div>
);

const THEME_RENDERERS = {
  timetimer: TimeTimerDisplay,
  jauge: JaugeDisplay,
  luxe: LuxeTimer,
  aplat: AplatTimer,
  aurora: AuroraTimer,
};

// ============================================================
// MAIN
// ============================================================

export default function TimerDisplay() {
  const { code } = useParams();
  const { dire, noeud } = useToast();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const { etat: state, restant: localTime, erreur, enLigne, envoyer } =
    useTimerLive(code, 'ecran', () => { if (soundEnabled) cloche(); });
  const ops = useDeroule({ etat: state, envoyer, dire });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showTransition, setShowTransition] = useState(false);
  const [showQRCode, setShowQRCode] = useState(false);
  const [panneau, setPanneau] = useState(false);
  // Le plein écran ne peut pas être déclenché sans geste de l'utilisateur :
  // les navigateurs l'interdisent. On propose donc, une seule fois.
  const [proposerPleinEcran, setProposerPleinEcran] = useState(() => {
    try { return !document.fullscreenElement && localStorage.getItem('td_plein_ecran_vu') !== '1'; } catch { return false; }
  });
  const refuserPleinEcran = useCallback(() => {
    setProposerPleinEcran(false);
    try { localStorage.setItem('td_plein_ecran_vu', '1'); } catch { /* ignore */ }
  }, []);

  const containerRef = useRef(null);
  const theme = THEMES.includes(state?.theme) ? state.theme : 'timetimer';
  const idCourant = state?.current_session?.id;

  useHead({});
  useVeille(Boolean(state));

  // ---- annonce de la session suivante ----
  // On suit l'id et non la position : insérer une session avant celle en cours
  // décale son numéro sans changer de session.
  const precedent = useRef(null);
  useEffect(() => {
    if (!idCourant) return undefined;
    const change = precedent.current !== null && precedent.current !== idCourant;
    precedent.current = idCourant;
    if (!change) return undefined;
    setShowTransition(true);
    const t = setTimeout(() => setShowTransition(false), 1800);
    return () => { clearTimeout(t); setShowTransition(false); };
  }, [idCourant]);

  // ---- pilotage depuis l'écran qui projette ----
  const [barreVisible, setBarreVisible] = useState(false);
  const masquerRef = useRef(null);
  const piloter = (action, corps) => ops.tenter(() => envoyer('POST', action, corps));

  const reveillerBarre = useCallback(() => {
    setBarreVisible(true);
    clearTimeout(masquerRef.current);
    // Elle disparaît d'elle-même : l'écran est projeté, il doit rester propre.
    masquerRef.current = setTimeout(() => setBarreVisible(false), 3500);
  }, []);

  useEffect(() => {
    window.addEventListener('pointermove', reveillerBarre);
    window.addEventListener('pointerdown', reveillerBarre);
    return () => {
      window.removeEventListener('pointermove', reveillerBarre);
      window.removeEventListener('pointerdown', reveillerBarre);
      clearTimeout(masquerRef.current);
    };
  }, [reveillerBarre]);

  // ---- sons : trois bips avant la fin, un carillon à l'échéance ----
  const dernierBip = useRef(null);
  const sonnee = useRef(null);
  useEffect(() => {
    if (state?.mode !== 'play') return;
    if (localTime > 0) {
      sonnee.current = null; // du temps a été ajouté : la fin resonnera
      if (localTime <= 3 && dernierBip.current !== localTime && soundEnabled) bip(localTime === 1);
      dernierBip.current = localTime;
    } else if (sonnee.current !== idCourant) {
      // Ouvert en plein dépassement : l'échéance est passée, on ne sonne pas.
      const enDirect = dernierBip.current !== null || localTime >= -1;
      sonnee.current = idCourant;
      if (soundEnabled && enDirect) carillon();
    }
  }, [localTime, soundEnabled, state?.mode, idCourant]);

  // ---- titre de l'onglet ----
  useEffect(() => {
    const nom = state?.current_session?.nom_session || 'Timer';
    const t = formatTemps(localTime);
    document.title = state?.mode === 'play' ? `${t} · ${nom}`
      : state?.mode === 'pause' ? `En pause, ${t} · ${nom}`
        : state?.mode === 'termine' ? 'Terminé | Timer par INSUFFLE' : 'Timer par INSUFFLE';
  }, [localTime, state?.mode, state?.current_session?.nom_session]);

  // ---- fullscreen ----
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  }, []);

  useEffect(() => {
    const h = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, []);

  // ---- keyboard shortcuts ----
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, .td-panneau') || e.ctrlKey || e.metaKey || e.altKey) {
        if (e.key === 'Escape') setPanneau(false);
        return;
      }
      // Espace et Entrée activent déjà le bouton qui a le focus.
      if (e.key === ' ' && e.target.matches?.('button:focus-visible, a:focus-visible')) return;
      switch (e.key.toLowerCase()) {
        case 'f': e.preventDefault(); toggleFullscreen(); break;
        case 'm': setSoundEnabled((s) => !s); break;
        case 'q': setShowQRCode((q) => !q); break;
        case 'd': e.preventDefault(); setPanneau((p) => !p); break;
        case 'c': navigator.clipboard?.writeText(code); break;
        case ' ':
          e.preventDefault();
          piloter(state?.mode === 'play' ? 'pause' : 'start');
          reveillerBarre();
          break;
        case 'arrowright': e.preventDefault(); piloter('next'); reveillerBarre(); break;
        case 'arrowleft': e.preventDefault(); piloter('previous'); reveillerBarre(); break;
        case '+': case '=': piloter('addtime', { seconds: 60 }); reveillerBarre(); break;
        case '-': piloter('addtime', { seconds: -60 }); reveillerBarre(); break;
        case 'escape': setShowQRCode(false); setPanneau(false); break;
        default: break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ---- derived ----
  const currentSession = state?.current_session;
  const couleurBrute = currentSession?.couleur || '#3b82f6';
  // Les couleurs de la charte sont denses : sur fond sombre, on les éclaircit.
  const sessionColor = ['luxe', 'aurora'].includes(theme) ? `color-mix(in srgb, ${couleurBrute} 58%, white)` : couleurBrute;
  const total = state?.effective_total || Math.max(currentSession?.duree_secondes || 1, localTime);
  const progress = Math.max(0, Math.min(1, localTime / total));
  const time = { display: formatTemps(localTime) };
  const isCritical = state?.mode === 'play' && localTime <= 10 && localTime > 0;
  const isOvertime = state?.mode !== 'termine' && localTime < 0;
  // Ce qui arrive ensuite : l'information que le facilitateur cherche en
  // priorité quand la session se termine.
  const nextSession = state?.sessions?.[(state?.session_en_cours ?? 0) + 1] || null;
  const Renderer = THEME_RENDERERS[theme];

  if (erreur === 'introuvable' && !state) {
    return (
      <div className="tdisplay theme-aplat td-error">
        <div className="td-error-card">
          <h1>Aucun timer avec le code {code}</h1>
          <p className="muted">Vérifiez les six chiffres. Un timer resté inutilisé plus de sept jours est supprimé.</p>
          <a className="btn btn-primary" href="/">Saisir un autre code</a>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="tdisplay theme-timetimer td-loading">
        <div className="loader" />
        <p>{enLigne ? 'Connexion au timer…' : 'Connexion impossible, nouvel essai…'}</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`tdisplay theme-${theme} ${isCritical ? 'is-critical' : ''} ${isOvertime ? 'is-overtime' : ''} ${barreVisible || panneau ? '' : 'est-calme'} ${panneau ? 'a-panneau' : ''}`}
      style={{ '--session-color': couleurBrute }}
    >
      {/* Jauge plein écran : le fond lui-même se vide, lisible de très loin */}
      {theme === 'jauge' && (
        <div className="td-gauge-bg" aria-hidden="true">
          <div
            className="td-gauge-fill"
            style={{
              height: `${Math.max(0, Math.min(1, progress)) * 100}%`,
              background: urgencyColor(progress, { vif: true }),
            }}
          />
        </div>
      )}

      {/* Header */}
      <header className="td-header">
        <div className="td-session-meta">
          <span className="td-session-index">
            Session {(state?.session_en_cours ?? 0) + 1} sur {state?.total_sessions || 1}
          </span>
          <h1 className="td-session-name">{insecable(currentSession?.nom_session || 'Timer')}</h1>
          {isOvertime && <span className="td-over-badge">Temps dépassé</span>}
        </div>
      </header>

      {/* Timer core */}
      <main className="td-main">
        <AnimatePresence mode="wait">
          <motion.div
            key={theme}
            className="td-core"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.35 }}
          >
            {Renderer && (
              <Renderer
                time={time}
                progress={progress}
                state={state}
                currentSession={currentSession}
                sessionColor={sessionColor}
              />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Live message */}
        <AnimatePresence>
          {state?.message_actuel && (
            <motion.div
              className="td-message"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              {state.message_actuel}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Invitation au plein écran : impossible à déclencher seul, un geste
          est exigé par le navigateur. */}
      {proposerPleinEcran && !isFullscreen && (
        <div className="td-plein-ecran">
          <span>Projeter en plein écran&nbsp;?</span>
          <button
            className="td-pe-oui"
            onClick={() => { toggleFullscreen(); refuserPleinEcran(); }}
          >
            Plein écran
          </button>
          <button className="td-pe-non" onClick={refuserPleinEcran} aria-label="Ne plus proposer">
            Plus tard
          </button>
        </div>
      )}

      {/* Barre de commandes : apparaît au mouvement de souris, s'efface seule */}
      <div className={`td-barre ${barreVisible ? 'is-visible' : ''}`}>
        <button onClick={() => piloter('previous')} title="Session précédente (←)" aria-label="Session précédente">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" /></svg>
        </button>
        <button onClick={() => piloter('addtime', { seconds: -60 })} title="Retirer 1 minute (−)" aria-label="Retirer une minute">
          −1 min
        </button>
        <button
          className="td-barre-play"
          onClick={() => piloter(state?.mode === 'play' ? 'pause' : 'start')}
          title="Démarrer ou mettre en pause (espace)"
          aria-label={state?.mode === 'play' ? 'Mettre en pause' : 'Démarrer'}
        >
          {state?.mode === 'play' ? (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
          )}
        </button>
        <button onClick={() => piloter('addtime', { seconds: 60 })} title="Ajouter 1 minute (+)" aria-label="Ajouter une minute">
          +1 min
        </button>
        <button onClick={() => piloter('next')} title="Session suivante (→)" aria-label="Session suivante">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M16 6h2v12h-2zM6 6l8.5 6L6 18z" /></svg>
        </button>
        <button onClick={() => setPanneau(true)} title="Modifier le déroulé (D)">
          <Icone nom="liste" taille={18} /> Déroulé
        </button>
      </div>

      {/* Ce qui arrive ensuite */}
      {nextSession && (
        <div className="td-next">
          <span className="td-next-label">Ensuite</span>
          <span className="td-next-name" style={{ '--next-color': nextSession.couleur }}>
            {nextSession.nom_session}
          </span>
          <span className="td-next-dur">
            {formatDuree(nextSession.duree_secondes)}
          </span>
        </div>
      )}

      {/* Session dots */}
      <div className="td-dots">
        {state?.sessions?.map((s, i) => (
          <span
            key={i}
            className={`td-dot ${i === state.session_en_cours ? 'is-active' : ''} ${i < state.session_en_cours ? 'is-done' : ''}`}
            style={{ '--dot-color': s.couleur }}
            title={s.nom_session}
          />
        ))}
      </div>

      {/* Footer */}
      <footer className="td-footer">
        <div className="td-foot-left">
          <span className="td-code">Code&nbsp;<strong>{state?.timer?.code || code}</strong></span>
          {/* Sans ce lien, le seul accès aux commandes était de scanner le QR
              avec un téléphone : impossible de piloter depuis la machine qui
              projette. */}
          <a
            className="td-pilot-btn"
            href={`/remote/${code}`}
            target="_blank"
            rel="noopener noreferrer"
            title="Ouvrir la télécommande"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
              <path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm5 16.5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z" />
            </svg>
            Piloter
          </a>
          <button className="td-icon-btn" onClick={() => setShowQRCode(true)} title="QR code (Q)" aria-label="Afficher le QR code de la télécommande">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="3" height="3" />
              <rect x="18" y="18" width="3" height="3" /><rect x="14" y="18" width="3" height="3" />
              <rect x="18" y="14" width="3" height="3" />
            </svg>
          </button>
        </div>

        {state?.fin_projetee && state?.mode !== 'termine' && (
          <span className="td-fin">
            Fin prévue&nbsp;
            <strong>
              {formatHeure(state.fin_projetee)}
            </strong>
            {Math.abs(state.derive_secondes || 0) >= 60 && (
              <em className={state.derive_secondes > 0 ? 'td-fin-retard' : 'td-fin-avance'}>
                {state.derive_secondes > 0 ? '+' : '−'}
                {formatDuree(Math.round(Math.abs(state.derive_secondes) / 60) * 60)}
              </em>
            )}
          </span>
        )}

        <a className="td-foot-brand" href="https://www.insuffle.com" target="_blank" rel="noopener noreferrer">
          Timer par <strong>INSUFFLE</strong>
        </a>

        <div className="td-foot-right">
          <button className="td-icon-btn" onClick={() => setSoundEnabled((s) => !s)} title="Son (M)" aria-label={soundEnabled ? 'Couper le son' : 'Activer le son'}>
            <Icone nom={soundEnabled ? 'son' : 'muet'} taille={18} />
          </button>
          <button className="td-icon-btn" onClick={toggleFullscreen} title="Plein écran (F)" aria-label="Basculer le plein écran">
            {isFullscreen ? (
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
              </svg>
            )}
          </button>
        </div>
      </footer>

      {/* QR modal */}
      <AnimatePresence>
        {showQRCode && (
          <motion.div
            className="td-qr-overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setShowQRCode(false)}
          >
            <motion.div
              className="td-qr-card"
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button className="td-qr-close" onClick={() => setShowQRCode(false)} aria-label="Fermer"><Icone nom="croix" taille={18} /></button>
              <h3>Piloter ce timer</h3>
              <QrCode url={`${window.location.origin}/remote/${code}`} alt="QR code vers la télécommande de ce timer" taille={220} />
              <p className="muted">Scannez pour piloter depuis un téléphone</p>
              <p className="td-qr-code">{state?.timer?.code || code}</p>
              <a
                className="btn btn-primary td-qr-open"
                href={`/remote/${code}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Ouvrir la télécommande ici
              </a>
              <p className="td-qr-url">{`${window.location.origin}/remote/${code}`}</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Session transition */}
      <AnimatePresence>
        {showTransition && currentSession && (
          <motion.div
            className="td-transition"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <motion.div
              className="td-transition-card"
              initial={{ scale: 0.85, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.85, opacity: 0 }}
              style={{ borderColor: sessionColor }}
            >
              <span className="td-transition-label">On passe à</span>
              <h2>{currentSession.nom_session}</h2>
              <span className="td-transition-time">{formatDuree(currentSession.duree_secondes)}</span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Completion */}
      <AnimatePresence>
        {state?.mode === 'termine' && (
          <motion.div
            className="td-complete"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <motion.div
              className="td-complete-card"
              initial={{ scale: 0.85 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200 }}
            >
              <div className="td-complete-check"><Icone nom="coche" taille={52} /></div>
              <h2>C’est terminé</h2>
              <p>{state.sessions.length > 1 ? `${state.sessions.length} sessions tenues` : state.timer.name}</p>
              <div className="td-complete-actions">
                <button className="btn btn-primary" onClick={() => setPanneau(true)}><Icone nom="plus" taille={18} /> Ajouter une session</button>
                <button className="btn btn-light" onClick={() => piloter('reset')}><Icone nom="rejouer" taille={18} /> Revenir au début</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Le déroulé, modifiable sans quitter l'écran projeté */}
      {panneau && (
        <aside className="td-panneau" aria-label="Déroulé">
          <header>
            <h2>Déroulé</h2>
            <button className="bouton-icone" onClick={() => setPanneau(false)} aria-label="Fermer le déroulé"><Icone nom="croix" /></button>
          </header>
          <SessionsEditor
            compact focusAjout sessions={state.sessions} ops={ops}
            direct={{ index: state.session_en_cours, mode: state.mode, restant: localTime }}
          />
        </aside>
      )}
      {!enLigne && <p className="td-hors-ligne" role="alert">Connexion perdue, le décompte continue sur cet écran</p>}
      {noeud}
    </div>
  );
}
