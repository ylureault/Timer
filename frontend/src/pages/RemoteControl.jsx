import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import Icone, { Marque } from '../components/Icones'
import SessionsEditor from '../components/SessionsEditor'
import { useToast } from '../components/Toast'
import useHead from '../hooks/useHead'
import { useDeroule, useTimerLive } from '../hooks/useTimerLive'
import useVeille from '../hooks/useVeille'
import { getSessionNotes, saveSessionNotes } from '../utils/features'
import { bip, cloche } from '../utils/sons'
import { formatDerive, formatDuree, formatHeure, formatTemps, insecable } from '../utils/sessions'
import '../styles/RemoteControl.css'

const THEMES = [
  ['timetimer', 'Cadran'], ['jauge', 'Plein écran'], ['luxe', 'Horloge'], ['aplat', 'Épuré'], ['aurora', 'Halo'],
]
const AJUSTEMENTS = [[-60, '−1 min'], [-30, '−30 s'], [30, '+30 s'], [60, '+1 min'], [300, '+5 min']]

const lireSon = () => { try { return localStorage.getItem('sound_enabled') !== 'false' } catch { return true } }

export default function RemoteControl() {
  const { code } = useParams()
  const { etat, restant, erreur, enLigne, envoyer } = useTimerLive(code, 'remote')
  const { dire, noeud } = useToast()
  const ops = useDeroule({ etat, envoyer, dire })
  const [son, setSon] = useState(lireSon)
  const [message, setMessage] = useState('')
  const [notes, setNotes] = useState('')
  const [barre, setBarre] = useState(false)
  const carte = useRef(null)
  const dialogue = useRef(null)
  const dernierBip = useRef(null)

  useHead({ titre: etat ? `${etat.timer.name} | Télécommande` : 'Télécommande | Timer par INSUFFLE' })
  useVeille(etat?.mode === 'play')

  const pret = Boolean(etat?.current_session)
  const idCourant = etat?.current_session?.id
  useEffect(() => { if (idCourant) setNotes(getSessionNotes(code, idCourant)) }, [code, idCourant])

  useEffect(() => {
    if (!son || etat?.mode !== 'play' || restant > 5 || restant < 1 || dernierBip.current === restant) return
    dernierBip.current = restant
    bip(restant === 1)
  }, [restant, son, etat?.mode])

  // La barre réduite n'apparaît que lorsque les commandes sortent de l'écran.
  useEffect(() => {
    if (!pret || !carte.current) return undefined
    const o = new IntersectionObserver(([e]) => setBarre(!e.isIntersecting && e.boundingClientRect.top < 0))
    o.observe(carte.current)
    return () => o.disconnect()
  }, [pret])

  if (erreur === 'introuvable' && !etat) {
    return (
      <div className="rc rc-etat">
        <div className="card">
          <h1>Aucun timer avec le code {code}</h1>
          <p>Vérifiez les six chiffres affichés à l’écran. Un timer resté inutilisé plus de sept jours est supprimé.</p>
          <a className="btn btn-primary" href="/">Saisir un autre code</a>
        </div>
      </div>
    )
  }
  if (!pret) {
    return <div className="rc rc-etat"><div className="loader" /><p>{enLigne ? 'Connexion au timer…' : 'Connexion impossible, nouvel essai…'}</p></div>
  }

  const { mode, session_en_cours: i, total_sessions: n, current_session: s } = etat
  const enCours = mode === 'play'
  const fini = mode === 'termine'
  const depasse = !fini && restant < 0
  const part = Math.max(0, Math.min(1, restant / etat.effective_total))
  const derive = formatDerive(etat.derive_secondes)
  const suivante = etat.sessions[i + 1]

  const agir = (chemin, corps, texte) => ops.tenter(() => envoyer('POST', chemin, corps), texte)
  const basculer = () => agir(enCours ? 'pause' : 'start')
  const sonner = async () => {
    if (son) cloche()
    const r = await envoyer('POST', 'sonner').catch(() => null)
    if (r) dire(r.ecrans ? 'Les écrans ont sonné' : 'Aucun écran connecté')
  }
  const envoyerMessage = async (e) => {
    e.preventDefault()
    const t = message.trim()
    if (t && await agir('message', { message: t }, 'Message affiché à l’écran')) setMessage('')
  }

  const boutonLecture = (petit) => (
    <button type="button" className={petit ? 'rc-mini-lecture' : 'rc-lecture'} onClick={basculer} aria-label={enCours ? 'Mettre en pause' : 'Démarrer'}>
      <Icone nom={enCours ? 'pause' : 'lire'} taille={petit ? 20 : 26} />
      {!petit && <span>{enCours ? 'Pause' : restant === s.duree_secondes ? 'Démarrer' : 'Reprendre'}</span>}
    </button>
  )

  return (
    <div className="rc" style={{ '--c': s.couleur }}>
      <header className="rc-tete">
        <Marque />
        <div className="rc-tete-actions">
          <button type="button" className="bouton-icone" aria-pressed={son} aria-label={son ? 'Couper les sons du téléphone' : 'Activer les sons du téléphone'} onClick={() => {
            const v = !son
            setSon(v)
            try { localStorage.setItem('sound_enabled', String(v)) } catch { /* ignore */ }
            dire(v ? 'Sons activés sur cet appareil' : 'Sons coupés sur cet appareil')
          }}><Icone nom={son ? 'son' : 'muet'} /></button>
          <a className="btn btn-sm btn-secondary" href={`/timer/${code}`} target="_blank" rel="noreferrer"><Icone nom="ecran" taille={17} /> Affichage</a>
        </div>
      </header>
      {!enLigne && <p className="rc-hors-ligne" role="alert">Connexion perdue. Reprise automatique dès que le réseau revient.</p>}

      <main className="rc-corps">
        <div className="rc-pilote">
          <section ref={carte} className={`card rc-carte ${depasse ? 'est-depasse' : ''}`}>
            <div className="rc-situation">
              <span>{etat.timer.name}</span>
              <span className="rc-code">{code}</span>
            </div>
            <h1>{fini ? 'Déroulé terminé' : insecable(s.nom_session)}</h1>
            <p className="rc-rang">
              {fini ? `${n} session${n > 1 ? 's' : ''} animée${n > 1 ? 's' : ''}` : `Session ${i + 1} sur ${n}`}
              {!fini && <> · {depasse ? 'temps dépassé' : enCours ? 'en cours' : 'en pause'}</>}
            </p>

            {fini ? (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => agir('reset')}><Icone nom="rejouer" /> Revenir au début</button>
            ) : (
              <>
                <div className="rc-temps" role="timer">{formatTemps(restant)}</div>
                <div className="rc-jauge" aria-hidden="true"><span style={{ transform: `scaleX(${part})` }} /></div>
                <div className="rc-transport">
                  <button type="button" className="rc-saut" onClick={() => agir('previous')} disabled={i === 0} aria-label="Session précédente"><Icone nom="precedent" taille={24} /></button>
                  {boutonLecture(false)}
                  <button type="button" className="rc-saut" onClick={() => agir('next')} aria-label={suivante ? `Session suivante : ${suivante.nom_session}` : 'Terminer le déroulé'}><Icone nom={suivante ? 'suivant' : 'coche'} taille={24} /></button>
                </div>
                <div className="rc-ajuster" role="group" aria-label="Ajuster le temps">
                  {AJUSTEMENTS.map(([v, t]) => <button key={v} type="button" onClick={() => agir('addtime', { seconds: v })}>{t}</button>)}
                </div>
                <dl className="rc-reperes">
                  <div><dt>Fin prévue</dt><dd>{formatHeure(etat.fin_projetee)}</dd></div>
                  <div><dt>Sur le plan</dt><dd className={`est-${derive.etat}`}>{derive.texte}</dd></div>
                  <div><dt>Écrans</dt><dd>{etat.viewers}</dd></div>
                </dl>
              </>
            )}
          </section>

          <button type="button" className="rc-sonnerie" onClick={sonner}><Icone nom="cloche" /> Faire sonner la salle</button>
        </div>

        <div className="rc-suite">
          <section className="card rc-bloc" aria-labelledby="t-deroule">
            <div className="rc-bloc-tete">
              <h2 id="t-deroule">Déroulé</h2>
              <span>{formatDuree(etat.sessions.reduce((t, x) => t + x.duree_secondes, 0))}</span>
            </div>
            <SessionsEditor compact sessions={etat.sessions} ops={ops} direct={{ index: i, mode, restant }} />
          </section>

          <section className="card rc-bloc">
            <h2 id="t-message">Message à l’écran</h2>
            <form className="rc-message" onSubmit={envoyerMessage}>
              <input type="text" className="input" value={message} maxLength={200} placeholder="On reprend dans 2 minutes" aria-labelledby="t-message" onChange={(e) => setMessage(e.target.value)} />
              <button type="submit" className="btn btn-bleu" disabled={!message.trim()}>Afficher</button>
            </form>
            {etat.message_actuel && (
              <div className="rc-message-actif">
                <Icone nom="message" taille={18} /><span>{etat.message_actuel}</span>
                <button type="button" className="lien-discret" onClick={() => agir('message', { message: null }, 'Message retiré')}>Retirer</button>
              </div>
            )}
          </section>

          <section className="card rc-bloc">
            <h2>Apparence de l’écran</h2>
            <div className="rc-themes">
              {THEMES.map(([id, t]) => (
                <button key={id} type="button" aria-pressed={etat.theme === id} onClick={() => agir('theme', { theme: id })}>
                  <span className={`rc-vignette v-${id}`} aria-hidden="true" />{t}
                </button>
              ))}
            </div>
            <h2 className="rc-second">À la fin d’une session</h2>
            <div className="segments rc-mode" role="group" aria-label="À la fin d’une session">
              <button type="button" aria-pressed={!etat.auto_mode} onClick={() => agir('auto-mode', { auto_mode: false })}>Je passe à la suite</button>
              <button type="button" aria-pressed={etat.auto_mode} onClick={() => agir('auto-mode', { auto_mode: true })}>La suite démarre seule</button>
            </div>
          </section>

          <section className="card rc-bloc">
            <h2 id="t-notes">Mes notes sur «&nbsp;{insecable(s.nom_session)}&nbsp;»</h2>
            <textarea className="textarea" value={notes} aria-labelledby="t-notes" placeholder="Visibles sur cet appareil uniquement" onChange={(e) => { setNotes(e.target.value); saveSessionNotes(code, s.id, e.target.value) }} />
          </section>

          <button type="button" className="lien-discret rc-recommencer" onClick={() => dialogue.current.showModal()}><Icone nom="rejouer" taille={17} /> Tout reprendre depuis le début</button>
        </div>
      </main>

      <div className={`rc-mini ${barre && !fini ? 'est-visible' : ''}`} inert={barre && !fini ? undefined : ''}>
        <strong className={depasse ? 'est-depasse' : ''}>{formatTemps(restant)}</strong>
        <span>{s.nom_session}</span>
        <button type="button" onClick={() => agir('addtime', { seconds: 60 })}>+1 min</button>
        {boutonLecture(true)}
      </div>

      <dialog ref={dialogue} className="dialogue" onClick={(e) => { if (e.target === dialogue.current) dialogue.current.close() }}>
        <h2>Tout reprendre depuis le début ?</h2>
        <p>Le timer revient à la première session, à l’arrêt. Votre déroulé ne change pas.</p>
        <div>
          <button type="button" className="btn btn-secondary" onClick={() => dialogue.current.close()}>Annuler</button>
          <button type="button" className="btn btn-bleu" onClick={() => { dialogue.current.close(); agir('reset', undefined, 'Retour au début') }}>Reprendre au début</button>
        </div>
      </dialog>
      {noeud}
    </div>
  )
}
