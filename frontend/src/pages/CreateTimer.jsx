import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Icone, { Marque } from '../components/Icones'
import QrCode from '../components/QrCode'
import SessionsEditor from '../components/SessionsEditor'
import { copier, useToast } from '../components/Toast'
import useHead from '../hooks/useHead'
import {
  deleteMonModele, depuisModele, exportSalonConfig, getBrouillon, getMesModeles, importSalonConfig,
  memoriserTimer, saveBrouillon, saveMonModele, SESSION_TEMPLATES,
} from '../utils/features'
import { formatDuree, formatHeure } from '../utils/sessions'
import '../styles/Atelier.css'

function Cree({ timer }) {
  const { dire, noeud } = useToast()
  const base = window.location.origin
  const affichage = `${base}/timer/${timer.code}`
  const telecommande = `${base}/remote/${timer.code}`
  const edition = `${base}/edit/${timer.edit_token}`
  const copierDire = async (t, message) => { await copier(t); dire(message) }

  return (
    <div className="at">
      <header className="at-tete"><Marque /></header>
      <main className="at-cree">
        <div className="at-cree-titre">
          <span className="at-cree-coche"><Icone nom="coche" taille={30} /></span>
          <h1>Votre timer est prêt</h1>
          <p>{timer.name}</p>
        </div>

        <div className="at-cree-duo">
          <section className="card at-cree-carte">
            <h2>1. Projetez</h2>
            <p>Sur l’écran de la salle, ou en partage d’écran.</p>
            <div className="at-code" aria-label={`Code du timer ${timer.code}`}>{timer.code}</div>
            <p className="at-aide">Les participants peuvent aussi taper ce code sur {window.location.host}.</p>
            <a className="btn btn-primary btn-lg btn-block" href={affichage} target="_blank" rel="noreferrer">
              <Icone nom="ecran" /> Ouvrir l’affichage
            </a>
            <button type="button" className="lien-discret" onClick={() => copierDire(affichage, 'Lien d’affichage copié')}>Copier le lien</button>
          </section>
          <section className="card at-cree-carte">
            <h2>2. Pilotez</h2>
            <p>Scannez avec votre téléphone.</p>
            <QrCode url={telecommande} alt="QR code de la télécommande" taille={148} />
            <a className="btn btn-secondary btn-lg btn-block" href={telecommande} target="_blank" rel="noreferrer">
              <Icone nom="telephone" /> Piloter depuis cet appareil
            </a>
            <button type="button" className="lien-discret" onClick={() => copierDire(telecommande, 'Lien de la télécommande copié')}>Copier le lien</button>
          </section>
        </div>

        <section className="at-cree-edition">
          <Icone nom="cle" />
          <div>
            <strong>Gardez votre lien de modification</strong>
            <p>Il ouvre l’éditeur complet du déroulé. Cet appareil le retient aussi, sur la page d’accueil.</p>
          </div>
          <div className="at-cree-edition-actions">
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => copierDire(edition, 'Lien de modification copié')}><Icone nom="copier" taille={16} /> Copier</button>
            <a className="btn btn-sm btn-secondary" href={edition}><Icone nom="crayon" taille={16} /> Modifier</a>
          </div>
        </section>
        {timer.espace && <a className="at-retour-espace" href={`/espace/${timer.espace}`}><Icone nom="retour" taille={16} /> Retour à l’espace</a>}
      </main>
      {noeud}
    </div>
  )
}

export default function CreateTimer() {
  const [params] = useSearchParams()
  const espace = params.get('espace')
  const [depart] = useState(() => {
    const m = SESSION_TEMPLATES[params.get('modele')]
    if (m) return { nom: m.name, sessions: depuisModele(m.sessions), auto: false }
    return getBrouillon() || { nom: '', sessions: [], auto: false }
  })
  const [nom, setNom] = useState(depart.nom || '')
  const [sessions, setSessions] = useState(depart.sessions)
  const [auto, setAuto] = useState(Boolean(depart.auto))
  const [modeles, setModeles] = useState(getMesModeles)
  const [envoi, setEnvoi] = useState(false)
  const [cree, setCree] = useState(null)
  const fichier = useRef(null)
  const compteur = useRef(0)
  const { dire, noeud } = useToast()

  useHead({
    titre: cree ? 'Votre timer est prêt | Timer par INSUFFLE' : 'Créer un timer partagé gratuit, sans inscription | Timer par INSUFFLE',
    description: 'Composez votre déroulé, projetez le temps restant et pilotez-le depuis votre téléphone. Gratuit, sans compte, prêt en une minute.',
    chemin: '/create',
    indexable: !espace && !cree,
  })

  useEffect(() => { if (!cree) saveBrouillon({ nom, sessions, auto }) }, [nom, sessions, auto, cree])

  const remplacer = (n, liste, message) => {
    const avant = { nom, sessions }
    setNom(n)
    setSessions(liste)
    dire(message, avant.sessions.length
      ? { action: 'Annuler', surAction: () => { setNom(avant.nom); setSessions(avant.sessions) } }
      : {})
  }

  const ops = {
    ajouter: (s, position) => setSessions((l) => {
      const n = [...l]
      n.splice(position ?? l.length, 0, { ...s, id: `n${Date.now()}_${compteur.current++}` })
      return n
    }),
    modifier: (id, patch) => setSessions((l) => l.map((s) => (s.id === id ? { ...s, ...patch } : s))),
    deplacer: (id, vers) => setSessions((l) => {
      const n = [...l]
      const [s] = n.splice(n.findIndex((x) => x.id === id), 1)
      n.splice(vers, 0, s)
      return n
    }),
    supprimer: (id) => {
      const place = sessions.findIndex((s) => s.id === id)
      const s = sessions[place]
      setSessions((l) => l.filter((x) => x.id !== id))
      dire(`« ${s.nom_session} » supprimée`, {
        action: 'Annuler',
        surAction: () => setSessions((l) => { const n = [...l]; n.splice(place, 0, s); return n }),
      })
    },
  }

  const importer = async (e) => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      const c = await importSalonConfig(f)
      remplacer(c.name || nom, depuisModele(c.sessions), 'Déroulé importé')
    } catch {
      dire('Ce fichier n’est pas un déroulé exporté depuis Timer', { erreur: true })
    }
  }

  const enregistrer = () => {
    const titre = nom.trim() || 'Déroulé sans titre'
    if (saveMonModele(titre, sessions)) {
      setModeles(getMesModeles())
      dire(`« ${titre} » enregistré dans vos déroulés`)
    } else dire('Enregistrement impossible sur cet appareil', { erreur: true })
  }

  const creer = async () => {
    setEnvoi(true)
    const titre = nom.trim() || 'Mon timer'
    try {
      const r = await fetch('/api/timer/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: titre, auto_mode: auto, espace_cle: espace || undefined,
          sessions: sessions.map(({ nom_session, duree_secondes, couleur, type }) => ({ nom_session, duree_secondes, couleur, type })),
        }),
      })
      const d = await r.json()
      if (!d.success) throw new Error(d.error)
      memoriserTimer({ ...d, name: titre, sessions_count: sessions.length })
      saveBrouillon(null)
      setCree({ ...d, name: titre, espace })
      window.scrollTo(0, 0)
    } catch {
      dire('La création n’a pas abouti. Vérifiez la connexion et réessayez.', { erreur: true })
      setEnvoi(false)
    }
  }

  if (cree) return <Cree timer={cree} />

  const total = sessions.reduce((t, s) => t + s.duree_secondes, 0)
  const vide = sessions.length === 0

  return (
    <div className="at">
      <header className="at-tete">
        <Marque />
        <a className="btn btn-ghost" href={espace ? `/espace/${espace}` : '/'}><Icone nom="retour" taille={16} /> {espace ? 'Mon espace' : 'Accueil'}</a>
      </header>

      <main className="at-corps">
        <div className="at-titre">
          <h1>Composez votre déroulé</h1>
          <p>Ajoutez vos sessions une à une, ou partez d’un modèle. Vous pourrez tout changer en direct.</p>
        </div>

        <div className="at-grille">
          <div className="at-principal">
            <section aria-labelledby="t-modeles">
              <h2 id="t-modeles" className="at-sous-titre">Partir d’un modèle</h2>
              <div className="at-modeles">
                {modeles.map((m) => (
                  <div key={m.id} className="at-modele est-mien">
                    <button type="button" onClick={() => remplacer(m.nom, depuisModele(m.sessions), `« ${m.nom} » chargé`)}>
                      <strong>{m.nom}</strong>
                      <span>Mon déroulé · {formatDuree(m.sessions.reduce((a, x) => a + (Number(x.duree_minutes) || 0) * 60, 0))}</span>
                    </button>
                    <button type="button" className="at-modele-retirer" aria-label={`Supprimer le déroulé ${m.nom}`} onClick={() => { deleteMonModele(m.id); setModeles(getMesModeles()) }}><Icone nom="croix" taille={15} /></button>
                  </div>
                ))}
                {Object.entries(SESSION_TEMPLATES).map(([k, m]) => (
                  <div key={k} className="at-modele">
                    <button type="button" onClick={() => remplacer(m.name, depuisModele(m.sessions), `Modèle « ${m.name} » chargé`)}>
                      <strong>{m.name}</strong>
                      <span>{m.sessions.length} sessions · {formatDuree(m.sessions.reduce((a, s) => a + s.duree_minutes * 60, 0))}</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="card at-carte">
              <label htmlFor="nom">Nom du timer</label>
              <input id="nom" type="text" className="input at-nom" maxLength={120} placeholder="Séminaire d’équipe" value={nom} onChange={(e) => setNom(e.target.value)} />
              <div className="at-carte-tete">
                <h2>Déroulé</h2>
                <div>
                  <button type="button" className="lien-discret" onClick={() => fichier.current.click()}>Importer</button>
                  {!vide && <button type="button" className="lien-discret" onClick={() => exportSalonConfig(nom || 'Mon timer', sessions)}>Exporter</button>}
                  <input ref={fichier} type="file" accept=".json,application/json" onChange={importer} hidden />
                </div>
              </div>
              <SessionsEditor sessions={sessions} ops={ops} />
              {vide && <p className="at-vide">Tapez un nom et une durée, par exemple « Tour de table 15 », puis Entrée. La session apparaît ici et vous enchaînez.</p>}
            </section>
          </div>

          <aside className="at-cote">
            <div className="card at-carte at-resume">
              <div className="at-total">
                <span>Durée totale</span>
                <strong>{vide ? '—' : formatDuree(total)}</strong>
                {!vide && <span>{sessions.length} session{sessions.length > 1 ? 's' : ''}, fin vers {formatHeure(Date.now() + total * 1000)} si vous démarrez maintenant</span>}
              </div>
              {!vide && (
                <div className="at-frise" aria-hidden="true">
                  {sessions.map((s) => <span key={s.id} style={{ flexGrow: s.duree_secondes, background: s.couleur }} />)}
                </div>
              )}
              <fieldset className="at-mode">
                <legend>À la fin d’une session</legend>
                <label className={auto ? '' : 'est-actif'}>
                  <input type="radio" name="mode" checked={!auto} onChange={() => setAuto(false)} />
                  <span><strong>Je passe à la suite</strong>L’écran affiche le dépassement.</span>
                </label>
                <label className={auto ? 'est-actif' : ''}>
                  <input type="radio" name="mode" checked={auto} onChange={() => setAuto(true)} />
                  <span><strong>La suite démarre seule</strong>Aucune intervention.</span>
                </label>
              </fieldset>
              <button type="button" className="btn btn-primary btn-lg btn-block at-creer" onClick={creer} disabled={envoi || vide}>
                {envoi ? 'Création…' : 'Créer le timer'}
              </button>
              <button type="button" className="btn btn-ghost btn-block" onClick={enregistrer} disabled={vide}><Icone nom="signet" taille={17} /> Garder ce déroulé</button>
            </div>
          </aside>
        </div>
      </main>
      {noeud}
    </div>
  )
}
