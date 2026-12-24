import { GUIDES } from '../content/guides'
import { Marque } from './Icones'

export const Entete = () => (
  <>
    <a className="lp-skip" href="#contenu">Aller au contenu</a>
    <header className="lp-nav">
      <div className="lp-nav-inner">
        <Marque />
        <nav className="lp-nav-links" aria-label="Navigation principale">
          <a href="/#fonctionnalites" className="lp-nav-link">Fonctionnalités</a>
          <a href="/#guides" className="lp-nav-link">Guides</a>
          <a href="/#faq" className="lp-nav-link">Questions</a>
          <a className="btn btn-primary btn-sm" href="/create">Créer un timer</a>
        </nav>
      </div>
    </header>
  </>
)

export const Pied = () => (
  <footer className="lp-footer">
    <div className="lp-footer-inner">
      <div className="lp-footer-brand">
        <Marque />
        <p className="lp-footer-tagline">Le minuteur gratuit des personnes qui animent, par INSUFFLE, cabinet de facilitation.</p>
      </div>
      <nav className="lp-footer-col" aria-label="Guides">
        <strong>Guides</strong>
        {GUIDES.map((g) => <a key={g.chemin} href={g.chemin}>{g.menu}</a>)}
      </nav>
      <nav className="lp-footer-col" aria-label="INSUFFLE">
        <strong>INSUFFLE</strong>
        <a href="https://www.insuffle.com">insuffle.com</a>
        <a href="https://ateliers.insuffle.com">Méthodes d’animation</a>
        <a href="https://www.linkedin.com/company/insuffle/">LinkedIn</a>
      </nav>
    </div>
    <div className="lp-footer-copy">© 2026 INSUFFLE</div>
  </footer>
)
