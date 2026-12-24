import { Fragment, useEffect, useRef, useState } from 'react'
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core'
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import Icone from './Icones'
import {
  borner, COULEURS, COULEUR_PAUSE, couleurSuivante, dureeEditable, DUREES_RAPIDES,
  formatDuree, formatHeure, formatTemps, lireDuree, lireSaisie,
} from '../utils/sessions'
import '../styles/SessionsEditor.css'

/* Garde la frappe en local et n'enregistre qu'à la sortie du champ : une mise
   à jour venue d'un autre appareil n'efface pas ce qu'on est en train d'écrire. */
function ChampNom({ valeur, surValider, ...props }) {
  const [texte, setTexte] = useState(valeur)
  const actif = useRef(false)
  useEffect(() => { if (!actif.current) setTexte(valeur) }, [valeur])
  return (
    <input
      type="text" maxLength={80} value={texte} aria-label="Nom de la session"
      onFocus={() => { actif.current = true }}
      onChange={(e) => setTexte(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') { setTexte(valeur); actif.current = false }
      }}
      onBlur={() => {
        actif.current = false
        const net = texte.trim()
        if (!net) setTexte(valeur)
        else if (net !== valeur) surValider(net)
      }}
      {...props}
    />
  )
}

function Duree({ secondes, surValider, nom }) {
  const [s, setS] = useState(secondes)
  const [texte, setTexte] = useState(null)
  const attente = useRef(null)
  useEffect(() => { if (!attente.current) setS(secondes) }, [secondes])
  useEffect(() => () => clearTimeout(attente.current), [])

  // Plusieurs appuis rapides ne font qu'un seul envoi.
  const viser = (v) => {
    setS(v)
    clearTimeout(attente.current)
    attente.current = setTimeout(() => { attente.current = null; surValider(v) }, 350)
  }
  const pas = (sens) => {
    const large = sens > 0 ? s >= 600 : s > 600
    viser(borner(s + sens * (large ? 300 : 60)))
  }
  return (
    <div className="duree" role="group" aria-label={`Durée de ${nom}`}>
      <button type="button" onClick={() => pas(-1)} disabled={s <= 60} aria-label="Raccourcir"><Icone nom="moins" taille={16} /></button>
      <label>
        <input
          type="text" inputMode="decimal" value={texte ?? dureeEditable(s)} aria-label="Durée en minutes"
          onFocus={(e) => { setTexte(dureeEditable(s)); const el = e.currentTarget; requestAnimationFrame(() => el.select()) }}
          onChange={(e) => setTexte(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          onBlur={() => {
            const v = lireDuree(texte)
            setTexte(null)
            if (v && v !== s) viser(v)
          }}
        />
        <span>min</span>
      </label>
      <button type="button" onClick={() => pas(1)} aria-label="Allonger"><Icone nom="plus" taille={16} /></button>
    </div>
  )
}

function Ajout({ sessions, surAjouter, direct, surFermer, autoFocus }) {
  const [texte, setTexte] = useState('')
  const [choix, setChoix] = useState(null)
  const [pause, setPause] = useState(null)
  const [place, setPlace] = useState('suivante')
  const champ = useRef(null)
  // Trois ajouts « juste après » de suite doivent rester dans l'ordre où on
  // les tape, pas s'empiler à l'envers.
  const [suite, setSuite] = useState(0)
  useEffect(() => { setSuite(0) }, [direct?.index, place])

  const lu = lireSaisie(texte)
  const estPause = pause ?? lu.pause
  const secondes = lu.minutes ? borner(lu.minutes * 60) : choix ?? 600

  useEffect(() => { if (autoFocus) champ.current?.focus() }, [autoFocus])

  const valider = (e) => {
    e?.preventDefault()
    surAjouter({
      nom_session: lu.nom || (estPause ? 'Pause' : `Session ${sessions.length + 1}`),
      duree_secondes: secondes,
      type: estPause ? 'pause' : 'session',
      couleur: estPause ? COULEUR_PAUSE : couleurSuivante(sessions),
    }, direct && place === 'suivante' ? direct.index + 1 + suite : undefined)
    if (direct && place === 'suivante') setSuite((n) => n + 1)
    setTexte('')
    setPause(null)
    setChoix(null)
    // On garde la main dans le champ : on enchaîne les sessions sans souris.
    champ.current?.focus()
  }

  return (
    <form className="ajout" onSubmit={valider}>
      <div className="ajout-ligne">
        <input
          ref={champ} type="text" className="input" value={texte} maxLength={90}
          placeholder="Tour de table 15" enterKeyHint="done"
          aria-label="Nouvelle session : son nom, puis sa durée en minutes"
          onChange={(e) => setTexte(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape' && surFermer) surFermer() }}
        />
        <button type="submit" className="btn btn-primary ajout-ok">
          <Icone nom="plus" taille={18} /> Ajouter <span className="ajout-duree">{formatDuree(secondes)}</span>
        </button>
      </div>
      <div className="ajout-options">
        <div className="puces" role="group" aria-label="Durée">
          {DUREES_RAPIDES.map((m) => (
            <button
              key={m} type="button" className="puce" aria-pressed={secondes === m * 60}
              disabled={Boolean(lu.minutes)} onClick={() => { setChoix(m * 60); champ.current?.focus() }}
            >{m} min</button>
          ))}
          <button type="button" className="puce" aria-pressed={estPause} onClick={() => setPause(!estPause)}>
            <Icone nom="tasse" taille={15} /> Pause
          </button>
        </div>
        {direct && (
          <div className="segments" role="group" aria-label="Où l’ajouter">
            <button type="button" aria-pressed={place === 'suivante'} onClick={() => setPlace('suivante')}>Juste après</button>
            <button type="button" aria-pressed={place === 'fin'} onClick={() => setPlace('fin')}>À la fin</button>
          </div>
        )}
        {surFermer && <button type="button" className="lien-discret" onClick={surFermer}>Fermer</button>}
      </div>
    </form>
  )
}

function Ligne({ s, i, total, compact, ouverte, surOuvrir, ops, direct, heure, surInserer }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: s.id })
  const courante = direct && i === direct.index
  const faite = direct && (i < direct.index || direct.mode === 'termine')
  const classe = [
    'ligne', courante && !faite && 'est-courante', faite && 'est-faite', isDragging && 'est-portee', ouverte && 'est-ouverte',
  ].filter(Boolean).join(' ')

  return (
    <li
      ref={setNodeRef} className={classe}
      style={{ transform: CSS.Translate.toString(transform), transition, '--c': s.couleur }}
      aria-current={courante ? 'step' : undefined}
    >
      <div className="ligne-tete">
        <button
          type="button" ref={setActivatorNodeRef} className="ligne-poignee"
          {...attributes} {...listeners} aria-label={`Déplacer ${s.nom_session}`}
        ><Icone nom="poignee" /></button>

        {compact ? (
          <button type="button" className="ligne-resume" onClick={surOuvrir} aria-expanded={ouverte}>
            <span className="ligne-pastille">{faite ? <Icone nom="coche" taille={14} /> : s.type === 'pause' ? <Icone nom="tasse" taille={14} /> : i + 1}</span>
            <span className="ligne-textes">
              <span className="ligne-nom">{s.nom_session}</span>
              <span className="ligne-meta">
                {formatDuree(s.duree_secondes)}
                {heure && <> · vers {formatHeure(heure)}</>}
              </span>
            </span>
            {courante && !faite && <span className={`ligne-temps ${direct.restant < 0 ? 'est-depasse' : ''}`}>{formatTemps(direct.restant)}</span>}
            <span className="ligne-chevron"><Icone nom="chevron" taille={18} /></span>
          </button>
        ) : (
          <>
            <button type="button" className="ligne-pastille" onClick={surOuvrir} aria-expanded={ouverte} aria-label={`Couleur et type de ${s.nom_session}`}>
              {s.type === 'pause' ? <Icone nom="tasse" taille={14} /> : i + 1}
            </button>
            <ChampNom className="ligne-champ" valeur={s.nom_session} surValider={(v) => ops.modifier(s.id, { nom_session: v })} />
            <Duree secondes={s.duree_secondes} nom={s.nom_session} surValider={(v) => ops.modifier(s.id, { duree_secondes: v })} />
            <button type="button" className="bouton-icone" onClick={surOuvrir} aria-expanded={ouverte} aria-label={`Options de ${s.nom_session}`}>
              <span className="ligne-chevron"><Icone nom="chevron" taille={18} /></span>
            </button>
          </>
        )}
      </div>

      {ouverte && (
        <div className="ligne-options">
          {compact && (
            <div className="ligne-edition">
              <ChampNom className="input" valeur={s.nom_session} surValider={(v) => ops.modifier(s.id, { nom_session: v })} />
              <Duree secondes={s.duree_secondes} nom={s.nom_session} surValider={(v) => ops.modifier(s.id, { duree_secondes: v })} />
            </div>
          )}
          <div className="ligne-style">
            <div className="couleurs" role="group" aria-label="Couleur">
              {COULEURS.map((c) => (
                <button key={c} type="button" style={{ background: c }} aria-label={`Couleur ${c}`} aria-pressed={s.couleur?.toLowerCase() === c} onClick={() => ops.modifier(s.id, { couleur: c })} />
              ))}
            </div>
            <div className="segments" role="group" aria-label="Type">
              <button type="button" aria-pressed={s.type !== 'pause'} onClick={() => ops.modifier(s.id, { type: 'session' })}>Session</button>
              <button type="button" aria-pressed={s.type === 'pause'} onClick={() => ops.modifier(s.id, { type: 'pause' })}>Pause</button>
            </div>
          </div>
          <div className="ligne-actions">
            {ops.aller && !courante && (
              <button type="button" className="btn btn-sm btn-bleu" onClick={() => { ops.aller(s.id); surOuvrir() }}><Icone nom="fleche" taille={16} /> Passer à cette session</button>
            )}
            <button type="button" className="btn btn-sm btn-secondary" onClick={surInserer}><Icone nom="plus" taille={16} /> Insérer après</button>
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => ops.ajouter({ nom_session: s.nom_session, duree_secondes: s.duree_secondes, couleur: s.couleur, type: s.type }, i + 1)}><Icone nom="copier" taille={16} /> Dupliquer</button>
            <button type="button" className="btn btn-sm btn-danger" disabled={total <= 1} onClick={() => ops.supprimer(s.id)}><Icone nom="corbeille" taille={16} /> Supprimer</button>
          </div>
        </div>
      )}
    </li>
  )
}

/* L'éditeur de déroulé, le même partout : création, page Modifier,
   télécommande et panneau de l'écran projeté.
   ops : { ajouter(session, position), modifier(id, patch), supprimer(id), deplacer(id, vers), aller?(id) }
   direct : { index, mode, restant } quand le timer existe déjà */
export default function SessionsEditor({ sessions, ops, direct = null, compact = false, focusAjout = false }) {
  const [ouverte, setOuverte] = useState(null)
  const [insertion, setInsertion] = useState(null)
  const [provisoire, setProvisoire] = useState(null)
  const capteurs = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const signature = sessions.map((s) => s.id).join()
  useEffect(() => { setProvisoire(null) }, [signature])
  const liste = provisoire || sessions

  const finGlisser = async ({ active, over }) => {
    if (!over || active.id === over.id) return
    const de = liste.findIndex((s) => s.id === active.id)
    const vers = liste.findIndex((s) => s.id === over.id)
    setProvisoire(arrayMove(liste, de, vers))
    await ops.deplacer(active.id, vers)
    setProvisoire(null)
  }

  // Heure de passage estimée de ce qui reste à venir.
  const heures = {}
  if (direct && direct.mode !== 'termine') {
    let t = Date.now() + Math.max(0, direct.restant) * 1000
    liste.forEach((s, i) => { if (i > direct.index) { heures[s.id] = t; t += s.duree_secondes * 1000 } })
  }

  return (
    <div className={`editeur ${compact ? 'est-compact' : ''}`}>
      <Ajout sessions={sessions} direct={direct} surAjouter={ops.ajouter} autoFocus={focusAjout} />
      <DndContext sensors={capteurs} collisionDetection={closestCenter} onDragEnd={finGlisser}>
        <SortableContext items={liste.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <ol className="lignes">
            {liste.map((s, i) => (
              <Fragment key={s.id}>
                <Ligne
                  s={s} i={i} total={liste.length} compact={compact} ops={ops} direct={direct} heure={heures[s.id]}
                  ouverte={ouverte === s.id} surOuvrir={() => setOuverte(ouverte === s.id ? null : s.id)}
                  surInserer={() => { setInsertion(s.id); setOuverte(null) }}
                />
                {insertion === s.id && (
                  <li className="ligne-insertion">
                    <Ajout
                      sessions={sessions} autoFocus surFermer={() => setInsertion(null)}
                      surAjouter={(n) => { ops.ajouter(n, i + 1); setInsertion(null) }}
                    />
                  </li>
                )}
              </Fragment>
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  )
}
