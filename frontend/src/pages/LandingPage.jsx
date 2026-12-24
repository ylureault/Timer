import { useState, useEffect, useRef } from 'react'
import Hero3D from '../components/Hero3D'
import Icone from '../components/Icones'
import { Entete, Pied } from '../components/Vitrine'
import { FAQ } from '../content/faq'
import { GUIDES } from '../content/guides'
import { PAGES } from '../content/seo'
import useHead from '../hooks/useHead'
import { getMesTimers, oublierTimer, getMesEspaces, memoriserEspace } from '../utils/features'
import { insecable } from '../utils/sessions'
import '../styles/LandingPage.css'

const WORDS = ['ateliers', 'réunions', 'formations', 'séminaires', 'comités', 'conférences']

/* <picture> : WebP d'abord (97 % plus léger que le PNG source), PNG en
   repli. Si aucun fichier n'existe, on retombe sur le pictogramme — la page
   ne montre jamais d'image cassée. */
function Illustration({ base, alt, icon, className = 'lp-fcard-illu' }) {
  const [ok, setOk] = useState(Boolean(base))

  if (base && ok) {
    return (
      <picture>
        <source srcSet={`/illustrations/${base}.webp`} type="image/webp" />
        <img
          className={className}
          src={`/illustrations/${base}.png`}
          alt={alt}
          loading="lazy"
          decoding="async"
          width="900"
          height="637"
          onError={() => setOk(false)}
        />
      </picture>
    )
  }

  if (!icon) return null

  return (
    <div className="lp-fcard-icon" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
        {icon}
      </svg>
    </div>
  )
}

const FEATURES = [
  {
    icon: <path d="M12 6V3L8 7l4 4V8a4 4 0 1 1-4 4H6a6 6 0 1 0 6-6z" />,
    illu: 't-synchro-a-la-seconde',
    alt: "Un écran de salle, un ordinateur portable et un téléphone affichant la même horloge",
    title: 'Synchro à la seconde',
    description:
      "L'écran de la salle, le vidéoprojecteur et votre téléphone affichent exactement le même temps.",
  },
  {
    icon: <path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm5 16.5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z" />,
    illu: 't-telecommande-dans-la-poche',
    alt: 'Une main appuie sur un téléphone qui pilote à distance l’horloge affichée sur un écran',
    title: 'Télécommande dans la poche',
    description:
      'Lancez, mettez en pause, ajoutez 2 minutes ou passez à la suite depuis votre mobile, sans rien installer.',
  },
  {
    icon: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
    illu: 't-deroule-complet',
    alt: 'Trois personnes observent une frise de sessions avec un curseur de progression',
    title: 'Déroulé complet',
    description:
      'Enchaînez vos sessions et vos pauses. Le groupe voit où il en est et ce qui arrive ensuite.',
  },
  {
    icon: <path d="M12 2a10 10 0 1 0 10 10h-2a8 8 0 1 1-8-8V2zm1 4h-2v7l5.25 3.15 1-1.64L13 11.8V6z" />,
    illu: 't-ajustable-en-direct',
    alt: 'Un doigt appuie sur un bouton plus qui allonge la première session d’une suite',
    title: 'Ajustable en direct',
    description:
      'Un débat s’étire, une étape manque ? Ajoutez du temps ou une session entière : le décompte continue, les écrans suivent.',
  },
  {
    icon: <path d="M3 5h18v2H3zm0 6h18v2H3zm0 6h12v2H3z" />,
    illu: 't-lisible-du-fond-de-la-salle',
    alt: 'Un public assis face à un grand écran affichant une horloge, chacun la voit',
    title: 'Lisible du fond de la salle',
    description:
      'Cinq affichages au choix. En plein écran, tout le fond se vide et change de couleur : on comprend sans lire.',
  },
  {
    icon: <path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z" />,
    illu: 't-sans-compte-sans-trace',
    alt: 'Un ordre du jour papier à la corbeille, remplacé par un QR code sur un téléphone',
    title: 'Sans compte, sans délai',
    description:
      'Pas d’inscription, pas de mot de passe, rien à installer. Un lien, un code à six chiffres, et c’est parti.',
  },
]

const STEPS = [
  {
    num: '1',
    title: 'Composez le déroulé',
    desc: 'Tapez « Tour de table 15 » et Entrée : la session est créée. Ou partez d’un modèle.',
  },
  {
    num: '2',
    title: 'Projetez le timer',
    desc: 'Ouvrez l’affichage sur l’écran de la salle, ou partagez-le en visio.',
  },
  {
    num: '3',
    title: 'Pilotez depuis le mobile',
    desc: 'Scannez le QR code. Pause, temps en plus, session suivante : tout est sous le pouce.',
  },
]

const PUBLICS = [
  'Facilitateurs et facilitatrices',
  'Formateurs',
  'Managers',
  'Consultants',
  'Enseignants',
  'Organisateurs d’événements',
]

const USECASES = [
  {
    titre: 'Atelier de co-construction',
    lien: '/minuteur-atelier',
    illu: 't-atelier-de-co-construction',
    alt: 'Un facilitateur anime un groupe debout autour d’une table couverte de post-it, une horloge projetée derrière lui',
    texte:
      'Idéation qui s’emballe, vote bâclé : un atelier se joue sur la tenue du temps. Projetez le déroulé et laissez l’écran porter la contrainte à votre place. Ce n’est plus vous qui coupez la parole.',
    meta: '6 à 8 sessions, 2 à 3 h',
  },
  {
    titre: 'Formation',
    lien: '/minuteur-formation',
    illu: 't-formation-montee-en-competences',
    alt: 'Le déroulé d’une journée de formation, sessions et pauses alternées du lever au coucher du soleil',
    texte:
      'Alternez apports, exercices et pauses. Les stagiaires voient quand la pause arrive et reviennent à l’heure parce que l’écran l’annonce. Un exercice déborde ? Raccourcissez le suivant en deux gestes.',
    meta: '8 à 12 sessions, une journée',
  },
  {
    titre: 'Réunion et comité de direction',
    lien: '/minuteur-reunion',
    illu: 't-rituels-agiles',
    alt: 'Six personnes échangent debout, en cercle, sous une grande horloge',
    texte:
      'Chaque point de l’ordre du jour a sa durée, visible de tous. Quand un sujet déborde, l’écran compte le dépassement et le groupe décide : continuer, ou passer à la suite.',
    meta: '5 à 7 sessions, 1 à 2 h',
  },
  {
    titre: 'Pitchs, soutenances et jurys',
    illu: 't-pitchs-soutenances-jurys',
    alt: 'Un public assis face à un grand écran affichant une horloge, chacun voit le même temps',
    texte:
      'Chaque intervenant dispose du même temps, affiché en grand. Le décompte devient un arbitre neutre : plus de discussion sur qui a parlé plus longtemps.',
    meta: '5 min par passage',
  },
]

function useLiveStats() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    let alive = true

    const load = async () => {
      try {
        const res = await fetch('/api/stats/live')
        if (!res.ok) return
        const data = await res.json()
        if (alive && data.success) setStats(data)
      } catch {
        /* réseau indisponible : on garde la dernière valeur connue */
      }
    }

    load()
    const id = setInterval(load, 10000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  return stats
}

const formatNumber = (n) =>
  typeof n === 'number' ? n.toLocaleString('fr-FR') : '—'

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/* Compteur qui s'incrémente vers sa valeur. Rend la donnée vivante plutôt
   que de la faire apparaître d'un coup. */
function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(typeof target === 'number' ? target : 0)
  const fromRef = useRef(0)

  useEffect(() => {
    if (typeof target !== 'number') return
    if (prefersReducedMotion()) {
      setValue(target)
      fromRef.current = target
      return
    }

    const from = fromRef.current
    if (from === target) return
    const start = performance.now()
    let raf

    const step = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setValue(Math.round(from + (target - from) * eased))
      if (t < 1) raf = requestAnimationFrame(step)
      else fromRef.current = target
    }

    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])

  return value
}

/* Révélation au défilement. On n'« arme » (= masque) qu'après avoir
   confirmé que l'observateur existe : sans lui, le contenu reste visible. */
function useReveal() {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    if (prefersReducedMotion()) return

    const targets = el.querySelectorAll('.reveal')
    targets.forEach((t) => t.classList.add('is-armed'))

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible')
            io.unobserve(e.target)
          }
        })
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.05 }
    )

    targets.forEach((t) => io.observe(t))

    // Filet de sécurité : si rien n'a été révélé au bout de 2 s
    // (observateur en échec, onglet en arrière-plan…), on démasque tout.
    const safety = setTimeout(() => {
      targets.forEach((t) => t.classList.add('is-visible'))
    }, 2000)

    return () => {
      io.disconnect()
      clearTimeout(safety)
    }
  }, [])

  return ref
}

/* Le minuteur de la vitrine tourne vraiment, au lieu d'être une image figée. */
function useDemoCountdown(from = 750) {
  const [left, setLeft] = useState(from)
  useEffect(() => {
    if (prefersReducedMotion()) return
    const id = setInterval(() => setLeft((v) => (v <= 1 ? from : v - 1)), 1000)
    return () => clearInterval(id)
  }, [from])
  return left
}

const mmss = (s) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function LiveStat({ label, value, hero = false }) {
  const shown = useCountUp(value)
  return (
    <div className={`lp-stat ${hero ? 'lp-stat-hero' : ''}`}>
      <dt>{label}</dt>
      <dd>{typeof value === 'number' ? shown.toLocaleString('fr-FR') : '—'}</dd>
    </div>
  )
}

function LandingPage() {
  useHead({ ...PAGES[0], indexable: true })
  const [joinCode, setJoinCode] = useState('')
  const [currentWordIndex, setCurrentWordIndex] = useState(0)
  const [joinError, setJoinError] = useState('')
  const stats = useLiveStats()
  const [mesTimers, setMesTimers] = useState([])
  const [mesEspaces, setMesEspaces] = useState([])
  const [creationEspace, setCreationEspace] = useState(false)
  const revealRef = useReveal()
  const demoLeft = useDemoCountdown(750)

  // Lus après l'affichage : le HTML pré-rendu ne connaît pas cet appareil.
  useEffect(() => {
    setMesTimers(getMesTimers())
    setMesEspaces(getMesEspaces())
  }, [])

  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    const interval = setInterval(
      () => setCurrentWordIndex((prev) => (prev + 1) % WORDS.length),
      2600
    )
    return () => clearInterval(interval)
  }, [])

  // Un espace se crée en un clic : pas de formulaire, pas de mot de passe.
  // Le lien retourné EST la clé, on le mémorise tout de suite sur l'appareil.
  const creerEspace = async () => {
    setCreationEspace(true)
    try {
      const r = await fetch('/api/espace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nom: 'Mon espace' }),
      })
      const d = await r.json()
      if (d.success) {
        memoriserEspace(d.cle, d.nom)
        window.location.assign(`/espace/${d.cle}`)
        return
      }
    } catch {
      /* on retombe sur l'état initial */
    }
    setCreationEspace(false)
  }

  const handleJoinTimer = () => {
    const trimmed = joinCode.trim()
    const digits = trimmed.replace(/-/g, '')
    if (digits.length < 6) {
      setJoinError('Un code contient six chiffres, par exemple 428-903.')
      return
    }
    setJoinError('')
    const formatted = trimmed.includes('-')
      ? trimmed
      : `${digits.slice(0, 3)}-${digits.slice(3, 6)}`
    window.location.assign(`/timer/${formatted}`)
  }

  // Formatage à la saisie : l'utilisateur tape 6 chiffres, le tiret s'ajoute.
  const handleJoinChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 6)
    setJoinCode(digits.length > 3 ? `${digits.slice(0, 3)}-${digits.slice(3)}` : digits)
    if (joinError) setJoinError('')
  }

  const ringRadius = 92
  const ringCircumference = 2 * Math.PI * ringRadius

  return (
    <div className="lp" ref={revealRef}>
      <Entete />

      <main id="contenu">
      {/* ================= HERO ================= */}
      <section className="lp-hero">
        <div className="lp-hero-bg" aria-hidden="true">
          <span className="lp-orb lp-orb-blue" />
          <span className="lp-orb lp-orb-yellow" />
        </div>

        <div className="lp-hero-grid">
          <div className="lp-hero-left">
            <span className="lp-eyebrow">Gratuit · Sans inscription</span>

            <h1 className="lp-hero-title">
              Le minuteur partagé de&nbsp;vos{' '}
              <span key={currentWordIndex} className="lp-rotating-word">{WORDS[currentWordIndex]}</span>
            </h1>

            <p className="lp-hero-desc">
              Projetez le temps qui reste, pilotez-le depuis votre téléphone,
              ajoutez une session sans arrêter le décompte.
            </p>

            <div className="lp-hero-actions">
              <a className="btn btn-primary btn-xl" href="/create">
                Créer mon timer <Icone nom="fleche" />
              </a>
              <div className="lp-join">
                <input
                  type="text"
                  inputMode="numeric"
                  className={`input lp-join-input ${joinError ? 'has-error' : ''}`}
                  placeholder="428-903"
                  maxLength={7}
                  value={joinCode}
                  onChange={handleJoinChange}
                  onKeyDown={(e) => e.key === 'Enter' && handleJoinTimer()}
                  aria-label="Code du timer à rejoindre"
                  aria-invalid={joinError ? 'true' : undefined}
                  aria-describedby={joinError ? 'lp-join-err' : undefined}
                />
                <button className="btn btn-secondary" onClick={handleJoinTimer}>
                  Rejoindre
                </button>
              </div>
            </div>

            {joinError && (
              <p className="lp-join-error" id="lp-join-err" role="alert">
                {joinError}
              </p>
            )}

            <div className="lp-espace-accroche">
              {mesEspaces.length > 0 ? (
                <>
                  <span>Vos espaces&nbsp;:</span>
                  {mesEspaces.slice(0, 3).map((e) => (
                    <a key={e.cle} className="lp-espace-lien" href={`/espace/${e.cle}`}>
                      {e.nom}
                    </a>
                  ))}
                </>
              ) : (
                <>
                  <span>Vous animez souvent&nbsp;?</span>
                  <button
                    className="lp-espace-bouton"
                    onClick={creerEspace}
                    disabled={creationEspace}
                  >
                    {creationEspace ? 'Création…' : 'Rangez vos timers dans un espace'}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Mise en scène : l'écran projeté + la télécommande */}
          <div className="lp-hero-right">
            <Hero3D>
            <div className="lp-mockup">
              {/* L'écran de la salle */}
              <div className="lp-screen">
                <div className="lp-screen-glow" aria-hidden="true" />
                <div className="lp-screen-head">
                  <span className="lp-screen-step">Session 2 sur 4</span>
                  <span className="lp-screen-name">Idéation</span>
                </div>

                <div className="lp-screen-ring anim-breathe">
                  <svg viewBox="0 0 224 224" className="lp-ring-svg" aria-hidden="true">
                    <circle className="lp-ring-track" cx="112" cy="112" r={ringRadius} />
                    <circle
                      className="lp-ring-progress"
                      cx="112"
                      cy="112"
                      r={ringRadius}
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringCircumference * (1 - demoLeft / 750)}
                      style={{ transition: 'stroke-dashoffset 1s linear' }}
                    />
                  </svg>
                  <div className="lp-ring-center">
                    <div className="lp-ring-time">{mmss(demoLeft)}</div>
                    <div className="lp-ring-status">
                      <span className="lp-ring-dot" />
                      En cours
                    </div>
                  </div>
                </div>

                <div className="lp-screen-dots" aria-hidden="true">
                  <span className="is-done" />
                  <span className="is-active" />
                  <span />
                  <span />
                </div>
              </div>

              {/* La télécommande, posée par-dessus */}
              <div className="lp-remote">
                <span className="lp-remote-label">Télécommande</span>
                <span className="lp-remote-time">{mmss(demoLeft)}</span>
                <div className="lp-remote-row">
                  <span className="lp-remote-btn">
                    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                  </span>
                  <span className="lp-remote-pill">+ 2 min</span>
                  <span className="lp-remote-pill">Suivant</span>
                </div>
              </div>

            </div>
            </Hero3D>
          </div>
        </div>
      </section>

      {/* ================= COMPTEUR LIVE ================= */}
      <section className="lp-live" aria-label="Activité en direct">
        <div className="lp-live-inner">
          <div className="lp-live-head">
            <span className="lp-live-pulse" aria-hidden="true" />
            <h2 className="lp-live-title">En ce moment</h2>
          </div>

          <dl className="lp-live-stats">
            <LiveStat hero label="Timers en cours" value={stats?.timers_en_cours} />
            <LiveStat label="Écrans connectés" value={stats?.ecrans_connectes} />
            <LiveStat label="Timers créés" value={stats?.timers_total} />
            <LiveStat label="Minutes animées" value={stats?.minutes_orchestrees} />
          </dl>
        </div>
      </section>

      {/* ================= MES TIMERS ================= */}
      {mesTimers.length > 0 && (
        <section className="lp-section lp-mes-timers" aria-label="Mes timers récents">
          <header className="lp-section-head">
            <h2>Reprendre un timer</h2>
            <p>
              Vos créations depuis cet appareil. Sans compte, le code est la seule
              clé&nbsp;: on le garde ici pour vous.
            </p>
          </header>

          <ul className="lp-timers">
            {mesTimers.map((t) => (
              <li key={t.code} className="lp-timer-carte">
                <div className="lp-timer-info">
                  <span className="lp-timer-nom">{t.name || 'Timer sans nom'}</span>
                  <span className="lp-timer-meta">
                    <code>{t.code}</code>
                    {t.sessions_count ? ` · ${t.sessions_count} sessions` : ''}
                    {t.created_at
                      ? ` · ${new Date(t.created_at).toLocaleDateString('fr-FR', {
                          day: 'numeric',
                          month: 'short',
                        })}`
                      : ''}
                  </span>
                </div>
                <div className="lp-timer-actions">
                  <a className="btn btn-secondary btn-sm" href={`/timer/${t.code}`}>
                    Afficher
                  </a>
                  <a className="btn btn-primary btn-sm" href={`/remote/${t.code}`}>
                    Piloter
                  </a>
                  {/* Le jeton d'édition était donné une fois à la création puis
                      jamais revu : le déroulé devenait impossible à modifier. */}
                  {t.edit_token && (
                    <a
                      className="btn btn-ghost btn-sm"
                      href={`/edit/${t.edit_token}`}
                      title="Modifier le déroulé"
                    >
                      Modifier
                    </a>
                  )}
                  <button
                    className="lp-timer-oubli"
                    onClick={() => setMesTimers(oublierTimer(t.code))}
                    aria-label={`Retirer ${t.name || t.code} de la liste`}
                    title="Retirer de la liste"
                  >
                    <Icone nom="croix" taille={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="lp-timers-note">
            Un timer inactif depuis plus de sept jours est supprimé du serveur ;
            il peut donc rester listé ici sans être joignable.
          </p>
        </section>
      )}

      {/* ================= FONCTIONNALITÉS ================= */}
      <section className="lp-section">
        <header className="lp-section-head">
          <h2>Tout ce qu’il faut pour tenir le temps</h2>
          <p>
            Pour le moment précis où la séance déborde et où il faut décider vite.
          </p>
        </header>

        {/* #features : ancre historique, des liens externes pointent dessus */}
        <span id="features" className="lp-anchor" aria-hidden="true" />
        <div className="lp-cards" id="fonctionnalites">
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="lp-fcard reveal"
            >
              <Illustration base={feature.illu} alt={feature.alt} icon={feature.icon} />
              <h3>{feature.title}</h3>
              <p>{insecable(feature.description)}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ================= CAS D'USAGE ================= */}
      <section className="lp-section lp-section-alt has-grain" id="cas-usage">
        <header className="lp-section-head reveal">
          <h2>Là où le temps décide de tout</h2>
          <p>
            Le minuteur ne fait pas l’animation à votre place. Il enlève la
            charge de surveiller la montre pendant que vous écoutez.
          </p>
        </header>

        <div className="lp-usecases">
          {USECASES.map((u) => (
            <article key={u.titre} className="lp-usecase reveal">
              <Illustration base={u.illu} alt={u.alt} className="lp-usecase-illu" />
              <h3>{u.titre}</h3>
              <p>{insecable(u.texte)}</p>
              <div className="lp-usecase-pied">
                <span className="lp-usecase-meta">{u.meta}</span>
                {u.lien && <a href={u.lien}>Voir un déroulé type <Icone nom="fleche" taille={16} /></a>}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ================= DÉROULÉ ================= */}
      <section className="lp-section lp-section-steps" id="deroule">
        <header className="lp-section-head">
          <h2>Trois étapes, une minute</h2>
          <p>Rien à apprendre. Vous ouvrez, vous animez.</p>
        </header>

        <ol className="lp-steps">
          {STEPS.map((step) => (
            <li key={step.num} className="lp-step reveal">
              <span className="lp-step-num">{step.num}</span>
              <h3>{step.title}</h3>
              <p>{insecable(step.desc)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ================= PUBLICS ================= */}
      <section className="lp-section lp-section-publics">
        <div className="lp-publics-card reveal has-grain">
          <h2>Fait pour celles et ceux qui animent</h2>
          <ul className="lp-publics">
            {PUBLICS.map((p) => (
              <li key={p} className="badge badge-primary">{p}</li>
            ))}
          </ul>
          <a className="btn btn-primary btn-lg" href="/create">Créer mon premier timer</a>
        </div>
      </section>

      {/* ================= GUIDES ================= */}
      <section className="lp-section lp-section-guides" id="guides">
        <header className="lp-section-head">
          <h2>Des guides, avec un déroulé prêt à lancer</h2>
        </header>
        <ul className="lp-guides">
          {GUIDES.map((g) => (
            <li key={g.chemin}>
              <a href={g.chemin}>
                <h3>{g.menu}</h3>
                <p>{g.description.split('. ')[0].replace(/\.$/, '')}.</p>
                <Icone nom="fleche" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* ================= FAQ ================= */}
      <section className="lp-section lp-section-faq" id="faq">
        <header className="lp-section-head">
          <h2>Questions fréquentes</h2>
        </header>

        <div className="lp-faq">
          {FAQ.map((item) => (
            <details
              key={item.q}
              className="lp-faq-item reveal"
              name="faq"
            >
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      </main>
      <Pied />
    </div>
  )
}

export default LandingPage
