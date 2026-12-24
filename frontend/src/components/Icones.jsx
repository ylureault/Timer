/* Un seul jeu d'icônes, au trait, à la place des emojis : ceux-ci changent
   de dessin d'un appareil à l'autre et cassent l'alignement. */
const TRAITS = {
  plus: <path d="M12 5v14M5 12h14" />,
  moins: <path d="M5 12h14" />,
  croix: <path d="M6 6l12 12M18 6 6 18" />,
  coche: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  poignee: <><circle cx="9" cy="6" r="1" /><circle cx="15" cy="6" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="9" cy="18" r="1" /><circle cx="15" cy="18" r="1" /></>,
  corbeille: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />,
  copier: <><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5" /></>,
  haut: <path d="M12 19V5M6 11l6-6 6 6" />,
  bas: <path d="M12 5v14M6 13l6 6 6-6" />,
  chevron: <path d="M6 9l6 6 6-6" />,
  tasse: <path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v2.5M12 3v2.5" />,
  cloche: <path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5M10 20a2.2 2.2 0 0 0 4 0" />,
  son: <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />,
  muet: <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" />,
  auto: <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />,
  ecran: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M9 20h6M12 16v4" /></>,
  telephone: <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18h2" /></>,
  liste: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  crayon: <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19zM14.5 6.5l3 3" />,
  retour: <path d="M19 12H5M11 6l-6 6 6 6" />,
  fleche: <path d="M5 12h14M13 6l6 6-6 6" />,
  rejouer: <path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4.5h4.5" />,
  lien: <path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  importer: <path d="M12 4v11M7 10.5l5 5 5-5M4 19.5h16" />,
  exporter: <path d="M12 16V5M7 9.5l5-5 5 5M4 19.5h16" />,
  signet: <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z" />,
  message: <path d="M4 5h16v11H9.5L5 20v-4H4z" />,
  palette: <path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2 0-1.4-1-1.6-1-2.7 0-1 .8-1.3 1.8-1.3H17a4 4 0 0 0 4-4c0-4.5-4-8-9-8zM7.5 12h.01M9.5 7.8h.01M14.5 7.5h.01" />,
  note: <path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5" />,
  cle: <><circle cx="8" cy="15" r="4" /><path d="M11 12l8.5-8.5M16 7l3 3" /></>,
  qr: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM20 14v.01M20 20v-2.5M14 20h2.5" />,
}
const PLEINS = {
  lire: <path d="M8 5.2v13.6c0 .8.9 1.3 1.6.8l10-6.8a1 1 0 0 0 0-1.6l-10-6.8C8.9 3.9 8 4.4 8 5.2z" />,
  pause: <><rect x="6" y="4.5" width="4.2" height="15" rx="1.3" /><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.3" /></>,
  suivant: <path d="M5 6v12c0 .8.9 1.3 1.6.8L15 13v5a1.3 1.3 0 0 0 2.6 0V6A1.3 1.3 0 0 0 15 6v5L6.6 5.2C5.9 4.7 5 5.2 5 6z" />,
  precedent: <path d="M19 6v12c0 .8-.9 1.3-1.6.8L9 13v5a1.3 1.3 0 0 1-2.6 0V6A1.3 1.3 0 0 1 9 6v5l8.4-5.8c.7-.5 1.6 0 1.6.8z" />,
}

export default function Icone({ nom, taille = 20 }) {
  const plein = PLEINS[nom]
  return (
    <svg
      className="icone" width={taille} height={taille} viewBox="0 0 24 24" aria-hidden="true" focusable="false"
      {...(plein
        ? { fill: 'currentColor' }
        : { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' })}
    >
      {plein || TRAITS[nom]}
    </svg>
  )
}

export const Logo = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="#d9e0f5" strokeWidth="2.5" />
    <path d="M12 3a9 9 0 0 1 9 9" stroke="#1f3a8b" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="12" cy="12" r="2.4" fill="#1f3a8b" />
  </svg>
)

export const Marque = () => (
  <a className="marque" href="/" aria-label="Timer par INSUFFLE, accueil">
    <Logo />
    <span>Timer <span className="marque-sep">·</span> <strong>INSUFFLE</strong></span>
  </a>
)
