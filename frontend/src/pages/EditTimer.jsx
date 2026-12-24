import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import Icone, { Marque } from '../components/Icones'
import QrCode from '../components/QrCode'
import SessionsEditor from '../components/SessionsEditor'
import { copier, useToast } from '../components/Toast'
import useHead from '../hooks/useHead'
import { useDeroule, useTimerLive } from '../hooks/useTimerLive'
import { depuisModele, exportSalonConfig, importSalonConfig, saveMonModele } from '../utils/features'
import { formatDerive, formatDuree, formatHeure, formatTemps } from '../utils/sessions'
import '../styles/Atelier.css'

export default function EditTimer() {
  const { token } = useParams()
  const [code, setCode] = useState(null)
  const [probleme, setProbleme] = useState(null)
  const [nom, setNom] = useState('')
  const { etat, restant, envoyer, appliquer, enLigne } = useTimerLive(code, 'remote')
  const { dire, noeud } = useToast()
  const ops = useDeroule({ etat, envoyer, dire })
  const fichier = useRef(null)
  const saisie = useRef(false)

  useHead({ titre: nom ? `${nom} | Modifier` : 'Modifier le timer | Timer par INSUFFLE' })

  useEffect(() => {
    fetch(`/api/timer/edit/${token}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.success) { setProbleme('introuvable'); return }
        setCode(d.timer.code)
        setNom(d.timer.name)
      })
      .catch(() => setProbleme('connexion'))
  }, [token])

  useEffect(() => { if (etat && !saisie.current) setNom(etat.timer.name) }, [etat])

  const enregistrer = async (corps, message) => {
    try {
      const r = await fetch(`/api/timer/edit/${token}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
      })
      const d = await r.json()
      if (!d.success) throw new Error(d.error)
      appliquer(d)
      dire(message)
    } catch {
      dire('Enregistrement impossible, réessayez', { erreur: true })
    }
  }

  const importer = async (e) => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    let c
    try { c = await importSalonConfig(f) } catch {
      dire('Ce fichier n’est pas un déroulé exporté depuis Timer', { erreur: true })
      return
    }
    enregistrer({ sessions: depuisModele(c.sessions).map(({ id, ...s }) => s) }, 'Déroulé importé')
  }

  if (probleme) {
    return (
      <div className="at at-etat">
        <div className="card">
          <h1>{probleme === 'introuvable' ? 'Ce lien ne mène à aucun timer' : 'Connexion impossible'}</h1>
          <p>{probleme === 'introuvable'
            ? 'Le lien a peut-être été coupé en le copiant, ou le timer est resté inutilisé plus de sept jours.'
            : 'Vérifiez votre connexion, puis rechargez la page.'}</p>
          <a className="btn btn-primary" href={probleme === 'introuvable' ? '/create' : ''}>{probleme === 'introuvable' ? 'Créer un timer' : 'Recharger'}</a>
        </div>
      </div>
    )
  }
  if (!etat) return <div className="at at-etat"><div className="loader" /><p>Ouverture du déroulé…</p></div>

  const base = window.location.origin
  const total = etat.sessions.reduce((t, s) => t + s.duree_secondes, 0)
  const lance = etat.mode === 'play' || etat.session_en_cours > 0 || restant !== etat.current_session.duree_secondes
  const derive = formatDerive(etat.derive_secondes)
  const liens = [
    ['Affichage à projeter', `${base}/timer/${code}`],
    ['Télécommande', `${base}/remote/${code}`],
    ['Lien de modification, à garder pour vous', `${base}/edit/${token}`],
  ]

  return (
    <div className="at">
      <header className="at-tete">
        <Marque />
        <div className="at-tete-actions">
          <a className="btn btn-sm btn-secondary" href={`/timer/${code}`} target="_blank" rel="noreferrer"><Icone nom="ecran" taille={17} /> Afficher</a>
          <a className="btn btn-sm btn-primary" href={`/remote/${code}`}><Icone nom="telephone" taille={17} /> Piloter</a>
        </div>
      </header>

      <main className="at-corps">
        <div className="at-titre">
          <input
            className="at-nom-titre" aria-label="Nom du timer" value={nom} maxLength={120}
            onFocus={() => { saisie.current = true }}
            onChange={(e) => setNom(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
            onBlur={() => {
              saisie.current = false
              const n = nom.trim()
              if (!n) setNom(etat.timer.name)
              else if (n !== etat.timer.name) enregistrer({ name: n }, 'Nom enregistré')
            }}
          />
          <p>{enLigne
            ? 'Chaque changement est enregistré et envoyé aux écrans aussitôt, même pendant que le timer tourne.'
            : 'Connexion perdue. Reprise automatique dès que le réseau revient.'}</p>
        </div>

        <div className="at-grille">
          <section className="card at-carte at-principal">
            <div className="at-carte-tete">
              <h2>Déroulé</h2>
              <div>
                <button type="button" className="lien-discret" onClick={() => fichier.current.click()}>Importer</button>
                <button type="button" className="lien-discret" onClick={() => exportSalonConfig(nom, etat.sessions)}>Exporter</button>
                <input ref={fichier} type="file" accept=".json,application/json" onChange={importer} hidden />
              </div>
            </div>
            <SessionsEditor sessions={etat.sessions} ops={ops} direct={{ index: etat.session_en_cours, mode: etat.mode, restant }} />
          </section>

          <aside className="at-cote">
            <div className="card at-carte at-resume">
              {lance && etat.mode !== 'termine' ? (
                <div className="at-total">
                  <span>{etat.mode === 'play' ? 'En cours' : 'En pause'} · {etat.current_session.nom_session}</span>
                  <strong className={restant < 0 ? 'est-depasse' : ''}>{formatTemps(restant)}</strong>
                  <span>Fin prévue à {formatHeure(etat.fin_projetee)} · {derive.texte.toLowerCase()}</span>
                </div>
              ) : (
                <div className="at-total">
                  <span>{etat.mode === 'termine' ? 'Déroulé terminé' : 'Durée totale'}</span>
                  <strong>{formatDuree(total)}</strong>
                  <span>{etat.sessions.length} session{etat.sessions.length > 1 ? 's' : ''}</span>
                </div>
              )}
              <div className="at-frise" aria-hidden="true">
                {etat.sessions.map((s, i) => <span key={s.id} className={i === etat.session_en_cours && lance ? 'est-ici' : ''} style={{ flexGrow: s.duree_secondes, background: s.couleur }} />)}
              </div>
              <button type="button" className="btn btn-ghost btn-block" onClick={() => {
                if (saveMonModele(nom, etat.sessions)) dire('Gardé dans vos déroulés')
              }}><Icone nom="signet" taille={17} /> Garder ce déroulé</button>
            </div>

            <div className="card at-carte at-partage">
              <h2>Partager</h2>
              <div className="at-partage-qr">
                <QrCode url={`${base}/remote/${code}`} alt="QR code de la télécommande" taille={104} />
                <div>
                  <span className="at-code est-petit">{code}</span>
                  <p>Scannez pour piloter depuis un téléphone.</p>
                </div>
              </div>
              {liens.map(([l, u]) => (
                <button key={u} type="button" className="at-lien" onClick={async () => { await copier(u); dire('Lien copié') }}>
                  <span>{l}</span><Icone nom="copier" taille={17} />
                </button>
              ))}
            </div>
          </aside>
        </div>
      </main>
      {noeud}
    </div>
  )
}
