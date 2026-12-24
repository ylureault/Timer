import Icone from '../components/Icones'
import { Entete, Pied } from '../components/Vitrine'
import { GUIDES } from '../content/guides'
import useHead from '../hooks/useHead'
import { SESSION_TEMPLATES } from '../utils/features'
import { formatDuree } from '../utils/sessions'
import '../styles/LandingPage.css'
import '../styles/Guide.css'

export default function GuidePage({ guide }) {
  const m = SESSION_TEMPLATES[guide.modele]
  const total = m.sessions.reduce((t, s) => t + s.duree_minutes, 0)
  const [image, alt] = guide.illustration
  useHead({ titre: guide.titre, description: guide.description, chemin: guide.chemin, indexable: true })

  return (
    <div className="lp">
      <Entete />
      <main id="contenu" className="gd">
        <div className="gd-tete">
          <div>
            <nav className="gd-fil" aria-label="Fil d’Ariane"><a href="/">Timer</a><span aria-hidden="true">/</span><span>{guide.menu}</span></nav>
            <h1>{guide.titre}</h1>
            <p className="gd-reponse">{guide.reponse}</p>
            <a className="btn btn-primary btn-xl" href={`/create?modele=${guide.modele}`}>Lancer cet exemple <Icone nom="fleche" /></a>
          </div>
          <picture>
            <source srcSet={`/illustrations/${image}.webp`} type="image/webp" />
            <img src={`/illustrations/${image}.png`} alt={alt} width="900" height="637" />
          </picture>
        </div>

        <section className="gd-exemple" aria-labelledby="t-exemple">
          <h2 id="t-exemple">Exemple&nbsp;: {m.name}, {formatDuree(total * 60)}</h2>
          <div className="gd-frise" aria-hidden="true">
            {m.sessions.map((s, i) => <span key={i} style={{ flexGrow: s.duree_minutes, background: s.couleur }} />)}
          </div>
          <table>
            <thead><tr><th scope="col">Session</th><th scope="col">Durée</th><th scope="col">Début</th></tr></thead>
            <tbody>
              {m.sessions.map((s, i) => {
                const debut = m.sessions.slice(0, i).reduce((t, x) => t + x.duree_minutes, 0)
                return (
                  <tr key={i}>
                    <th scope="row"><i style={{ background: s.couleur }} />{s.nom_session}</th>
                    <td>{formatDuree(s.duree_minutes * 60)}</td>
                    <td>{debut ? `+${formatDuree(debut * 60)}` : 'Départ'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <a className="gd-lien" href={`/create?modele=${guide.modele}`}>Ouvrir ce déroulé dans l’éditeur et l’adapter <Icone nom="fleche" taille={17} /></a>
        </section>

        <article className="gd-texte">
          {guide.sections.map((s) => (
            <section key={s.titre}>
              <h2>{s.titre}</h2>
              {s.texte.map((t) => <p key={t}>{t}</p>)}
            </section>
          ))}
          <section>
            <h2>Questions fréquentes</h2>
            {guide.faq.map(([q, r]) => <div key={q} className="gd-question"><h3>{q}</h3><p>{r}</p></div>)}
          </section>
        </article>

        <nav className="gd-autres" aria-label="Autres guides">
          <h2>À lire aussi</h2>
          <ul>{GUIDES.filter((g) => g !== guide).map((g) => <li key={g.chemin}><a href={g.chemin}>{g.menu}<Icone nom="fleche" taille={18} /></a></li>)}</ul>
        </nav>
      </main>
      <Pied />
    </div>
  )
}
