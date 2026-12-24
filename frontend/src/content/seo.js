import { SESSION_TEMPLATES } from '../utils/features'
import { FAQ } from './faq'
import { GUIDES } from './guides'

/* Tout ce que les moteurs lisent, au même endroit que le contenu affiché :
   les données structurées ne peuvent pas raconter autre chose que la page. */
export const SITE = 'https://timer.insuffle.com'

const faqLd = (liste) => ({
  '@type': 'FAQPage',
  mainEntity: liste.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
})
const organisation = {
  '@type': 'Organization',
  '@id': `${SITE}/#insuffle`,
  name: 'INSUFFLE',
  url: 'https://www.insuffle.com',
  logo: `${SITE}/icons/icon-512.png`,
  sameAs: ['https://www.linkedin.com/company/insuffle/', 'https://ateliers.insuffle.com'],
}
const application = {
  '@type': 'WebApplication',
  '@id': `${SITE}/#app`,
  name: 'Timer par INSUFFLE',
  url: `${SITE}/`,
  description: 'Minuteur partagé gratuit pour ateliers, formations et réunions : on projette le temps restant, on pilote depuis son téléphone et on modifie le déroulé en direct.',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Tout navigateur récent',
  inLanguage: 'fr',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
  featureList: [
    'Déroulé de plusieurs sessions et pauses',
    'Ajout et modification de sessions pendant le décompte',
    'Télécommande sur téléphone par QR code',
    'Cinq affichages en plein écran',
    'Heure de fin prévue et retard sur le plan',
    'Passage manuel ou automatique d’une session à l’autre',
    'Message à l’écran et sonnerie à distance',
    'Sans inscription',
  ],
  screenshot: `${SITE}/og-image.png`,
  publisher: { '@id': `${SITE}/#insuffle` },
}
const site = { '@type': 'WebSite', '@id': `${SITE}/#site`, url: `${SITE}/`, name: 'Timer par INSUFFLE', inLanguage: 'fr', publisher: { '@id': `${SITE}/#insuffle` } }

export const PAGES = [
  {
    chemin: '/',
    fichier: 'index.html',
    titre: 'Timer partagé gratuit pour ateliers et réunions | INSUFFLE',
    description: 'Projetez le temps restant, pilotez-le depuis votre téléphone et changez le déroulé en direct. Le minuteur gratuit des facilitateurs, sans inscription.',
    ld: [organisation, site, application, faqLd(FAQ)],
  },
  ...GUIDES.map((g) => ({
    chemin: g.chemin,
    fichier: `${g.chemin.slice(1)}.html`,
    titre: g.titre,
    description: g.description,
    ld: [
      organisation, application,
      {
        '@type': 'Article', headline: g.titre, description: g.description, inLanguage: 'fr',
        mainEntityOfPage: SITE + g.chemin, image: `${SITE}/illustrations/${g.illustration[0]}.png`,
        author: { '@id': `${SITE}/#insuffle` }, publisher: { '@id': `${SITE}/#insuffle` }, about: { '@id': `${SITE}/#app` },
      },
      faqLd(g.faq.map(([q, a]) => ({ q, a }))),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Timer par INSUFFLE', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: g.menu, item: SITE + g.chemin },
        ],
      },
    ],
  })),
  {
    chemin: '/create',
    fichier: 'create.html',
    vide: true,
    titre: 'Créer un timer partagé gratuit, sans inscription | INSUFFLE',
    description: 'Composez votre déroulé, projetez le temps restant et pilotez-le depuis votre téléphone. Gratuit, sans compte, prêt en une minute.',
    ld: [organisation, application],
  },
]

const deroule = (m) => m.sessions.map((s) => `- ${s.nom_session} : ${s.duree_minutes} min`).join('\n')

export const llms = () => `# Timer par INSUFFLE

> Minuteur partagé en ligne, gratuit et sans inscription, pour les personnes qui animent des ateliers, des formations et des réunions. On compose un déroulé, on projette le temps restant, on pilote depuis son téléphone et on modifie les sessions en direct. Édité par INSUFFLE, cabinet de facilitation français.

Site : ${SITE}/
Créer un timer : ${SITE}/create
Langue : français. Prix : gratuit. Compte : aucun.

## Ce que fait l’outil

${application.featureList.map((f) => `- ${f}`).join('\n')}

## Comment s’en servir

1. Composer le déroulé sur ${SITE}/create, ou partir d’un modèle. On tape « Tour de table 15 » pour ajouter une session de quinze minutes.
2. Ouvrir l’affichage sur l’écran de la salle, ou partager le code à six chiffres.
3. Scanner le QR code pour piloter depuis un téléphone : pause, temps en plus, session suivante, ajout d’une session.

## Guides

${GUIDES.map((g) => `- [${g.menu}](${SITE}${g.chemin}) : ${g.reponse}`).join('\n')}

## Exemples de déroulés

${Object.values(SESSION_TEMPLATES).map((m) => `### ${m.name}\n\n${deroule(m)}`).join('\n\n')}

## Questions fréquentes

${FAQ.map((f) => `### ${f.q}\n\n${f.a}`).join('\n\n')}
`
