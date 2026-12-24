import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import Icone, { Marque } from '../components/Icones'
import { copier, useToast } from '../components/Toast'
import useHead from '../hooks/useHead'
import { memoriserEspace, oublierEspace } from '../utils/features'
import { formatDuree } from '../utils/sessions'
import '../styles/Espace.css'


const formatDate = (iso) => {
  if (!iso) return ''
  const d = new Date(iso.replace(' ', 'T') + (iso.includes('Z') ? '' : 'Z'))
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

const ETATS = {
  play: { texte: 'En cours', classe: 'est-actif' },
  pause: { texte: 'À l’arrêt', classe: 'est-pause' },
  termine: { texte: 'Terminé', classe: 'est-fini' },
}

export default function EspacePage() {
  const { cle } = useParams()
  const [donnees, setDonnees] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [chargement, setChargement] = useState(true)
  const [renomme, setRenomme] = useState(false)
  const [nouveauNom, setNouveauNom] = useState('')
  const { dire, noeud } = useToast()

  const charger = useCallback(async () => {
    try {
      const r = await fetch(`/api/espace/${cle}`)
      const d = await r.json()
      if (d.success) {
        setDonnees(d)
        setErreur(null)
        memoriserEspace(cle, d.espace.nom)
      } else {
        setErreur('introuvable')
        oublierEspace(cle)
      }
    } catch {
      setErreur((e) => e || 'connexion')
    } finally {
      setChargement(false)
    }
  }, [cle])

  useEffect(() => {
    charger()
    // Les timers de l'espace changent d'état pendant qu'on anime.
    const id = setInterval(charger, 10000)
    return () => clearInterval(id)
  }, [charger])

  // La clé EST l'accès : la page n'est pas indexable, et le serveur coupe
  // l'en-tête Referer pour qu'elle ne parte pas chez les sites visités ensuite.
  useHead({ titre: donnees ? `${donnees.espace.nom} | Timer par INSUFFLE` : 'Espace | Timer par INSUFFLE' })

  const copierLien = async () => {
    await copier(window.location.href)
    dire('Lien de l’espace copié')
  }

  const enregistrerNom = async () => {
    const nom = nouveauNom.trim()
    if (!nom || nom === donnees?.espace?.nom) return setRenomme(false)
    await fetch(`/api/espace/${cle}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nom }),
    })
    setRenomme(false)
    charger()
  }

  const retirer = async (code, nom) => {
    const r = await fetch(`/api/espace/${cle}/timer/${code}`, { method: 'DELETE' }).catch(() => null)
    if (!r?.ok) { dire('Action impossible, réessayez', { erreur: true }); return }
    charger()
    dire(`« ${nom} » retiré de l’espace`, {
      action: 'Annuler',
      surAction: async () => {
        await fetch(`/api/espace/${cle}/timer/${code}`, { method: 'PUT' }).catch(() => {})
        charger()
      },
    })
  }

  if (chargement) {
    return (
      <div className="esp esp-etat">
        <div className="loader" />
        <p className="muted">Ouverture de l’espace…</p>
      </div>
    )
  }

  if (erreur && !donnees) {
    return (
      <div className="esp esp-etat">
        <div className="esp-etat-carte card">
          <h1>{erreur === 'connexion' ? 'Connexion impossible' : 'Ce lien ne mène à aucun espace'}</h1>
          <p className="muted">
            {erreur === 'connexion'
              ? 'Nouvel essai automatique dans quelques secondes.'
              : 'Il a peut-être été coupé en le copiant, ou l’espace est resté inutilisé plus de six mois.'}
          </p>
          <a className="btn btn-primary" href="/">Aller à l’accueil</a>
        </div>
      </div>
    )
  }

  const { espace, timers } = donnees
  const totalSecondes = timers.reduce((t, x) => t + (x.duree_totale || 0), 0)

  return (
    <div className="esp">
      <header className="esp-tete">
        <Marque />
        <button className="btn btn-secondary btn-sm" onClick={copierLien}>
          <Icone nom="lien" taille={17} /> Copier le lien
        </button>
      </header>

      <main className="esp-corps">
        <div className="esp-titre">
          {renomme ? (
            <input
              className="input esp-titre-champ"
              value={nouveauNom}
              onChange={(e) => setNouveauNom(e.target.value)}
              onBlur={enregistrerNom}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.target.blur()
                if (e.key === 'Escape') { setNouveauNom(espace.nom); setRenomme(false) }
              }}
              maxLength={80}
              autoFocus
              aria-label="Nom de l’espace"
            />
          ) : (
            <h1>
              {espace.nom}
              <button
                className="esp-renommer"
                onClick={() => { setNouveauNom(espace.nom); setRenomme(true) }}
                aria-label="Renommer l’espace"
                title="Renommer"
              >
                <Icone nom="crayon" taille={18} />
              </button>
            </h1>
          )}
          <p className="esp-resume">
            {timers.length === 0
              ? 'Aucun timer pour le moment'
              : `${timers.length} timer${timers.length > 1 ? 's' : ''} · ${formatDuree(totalSecondes)} au total`}
          </p>
        </div>

        <div className="esp-actions">
          <a className="btn btn-primary btn-lg" href={`/create?espace=${cle}`}>
            <Icone nom="plus" /> Créer un timer dans cet espace
          </a>
        </div>

        {timers.length === 0 ? (
          <div className="esp-vide card">
            <p>
              Cet espace est vide. Les timers que vous y créerez resteront rangés
              ici, sans compte ni mot de passe.
            </p>
          </div>
        ) : (
          <ul className="esp-liste">
            {timers.map((t) => {
              const etat = ETATS[t.mode] || ETATS.pause
              return (
                <li key={t.code} className={`esp-carte ${etat.classe}`}>
                  <div className="esp-carte-haut">
                    <span className="esp-etat-pastille" aria-hidden="true" />
                    <div className="esp-carte-info">
                      <span className="esp-carte-nom">{t.name}</span>
                      <span className="esp-carte-meta">
                        <code>{t.code}</code> · {t.nb_sessions} session
                        {t.nb_sessions > 1 ? 's' : ''} · {formatDuree(t.duree_totale)}
                        {t.created_at ? ` · ${formatDate(t.created_at)}` : ''}
                      </span>
                    </div>
                    <span className="esp-carte-etat">{etat.texte}</span>
                  </div>

                  <div className="esp-carte-actions">
                    <a className="btn btn-secondary btn-sm" href={`/timer/${t.code}`}>
                      Afficher
                    </a>
                    <a className="btn btn-primary btn-sm" href={`/remote/${t.code}`}>
                      Piloter
                    </a>
                    {t.edit_token && (
                      <a className="btn btn-ghost btn-sm" href={`/edit/${t.edit_token}`}>
                        Modifier
                      </a>
                    )}
                    <button
                      className="esp-retirer"
                      onClick={() => retirer(t.code, t.name)}
                      title="Retirer de l’espace (le timer reste joignable par son code)"
                      aria-label={`Retirer ${t.name} de l’espace`}
                    >
                      <Icone nom="croix" taille={17} />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <p className="esp-avertissement">
          <strong>Ce lien est la clé de l’espace.</strong> Gardez-le en favori :
          il n’y a ni compte ni mot de passe pour le retrouver. Toute personne
          qui l’obtient accède à ces timers.
        </p>
      </main>
      {noeud}
    </div>
  )
}
