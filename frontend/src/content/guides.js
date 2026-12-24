import { insecable } from '../utils/sessions'

/* Pages de contenu. Chacune répond d'abord à la question posée, en deux
   phrases qu'un moteur ou une IA peut citer telles quelles, puis donne un
   déroulé réel qu'on lance en un clic. */
const BRUTS = [
  {
    chemin: '/minuteur-atelier',
    menu: 'Minuteur pour atelier',
    titre: 'Minuteur pour atelier : tenir le temps sans couper la parole',
    description: 'Un minuteur d’atelier gratuit à projeter : déroulé complet, télécommande sur téléphone, sessions modifiables en direct. Exemple d’atelier de 2 h 15 prêt à lancer.',
    reponse: 'Un minuteur d’atelier affiche à tout le groupe le temps restant de l’étape en cours et ce qui vient après. Avec Timer par INSUFFLE, vous préparez les étapes, vous projetez l’écran et vous gardez la main depuis votre téléphone, gratuitement et sans compte.',
    illustration: ['t-atelier-de-co-construction', 'Un facilitateur anime un groupe autour d’une table couverte de post-it, une horloge projetée derrière lui'],
    modele: 'atelier',
    sections: [
      {
        titre: 'Pourquoi projeter le temps plutôt que de le surveiller',
        texte: [
          'Quand l’animateur est le seul à voir l’heure, c’est lui qui interrompt. Quand le temps est au mur, le groupe se régule : on voit la fin approcher, on conclut.',
          'Le disque passe du vert à l’orange puis au rouge. Personne n’a besoin de lire les chiffres pour comprendre où on en est, même au fond de la salle.',
        ],
      },
      {
        titre: 'Répartir le temps entre divergence et convergence',
        texte: [
          'Le piège classique est de laisser filer l’idéation et de voter en cinq minutes. Donnez à la convergence au moins autant de temps qu’à la production d’idées : regrouper, discuter et choisir prend plus longtemps qu’il n’y paraît.',
          'Prévoyez une marge avant la clôture. Si vous prenez du retard, la télécommande vous donne la nouvelle heure de fin et vous décidez tout de suite quoi raccourcir.',
        ],
      },
      {
        titre: 'Quand l’atelier ne suit pas le plan',
        texte: [
          'Un échange mérite cinq minutes de plus ? Ajoutez-les d’un geste. Une étape devient inutile ? Supprimez-la. Il en manque une ? Tapez son nom et sa durée, elle s’insère juste après celle en cours. Le décompte ne s’arrête pas.',
        ],
      },
    ],
    faq: [
      ['Combien d’étapes prévoir dans un atelier de deux heures ?', 'Six à huit, pause comprise. Au-delà, les transitions consomment le temps gagné. L’exemple de cette page tient en sept sessions sur 2 h 15.'],
      ['Comment gérer des sous-groupes avec le même minuteur ?', 'Donnez le code à six chiffres : chaque sous-groupe ouvre le même timer sur son ordinateur ou son téléphone et voit exactement le même temps.'],
    ],
  },
  {
    chemin: '/minuteur-formation',
    menu: 'Minuteur pour formation',
    titre: 'Minuteur pour formation : une journée rythmée, pauses comprises',
    description: 'Projetez le déroulé de votre formation, annoncez les pauses et ajustez les durées en direct. Exemple de journée de 6 h prêt à lancer. Gratuit, sans inscription.',
    reponse: 'Un minuteur de formation enchaîne apports, exercices et pauses sur une journée, et montre aux stagiaires combien de temps il leur reste. Timer par INSUFFLE est gratuit, se projette en plein écran et se pilote depuis le téléphone du formateur.',
    illustration: ['t-formation-montee-en-competences', 'Une journée de formation, sessions et pauses alternées du lever au coucher du soleil'],
    modele: 'formationJournee',
    sections: [
      {
        titre: 'Faire revenir tout le monde à l’heure',
        texte: [
          'Laissez le décompte de la pause à l’écran. Les stagiaires savent qu’il reste quatre minutes sans avoir à demander, et le carillon annonce la reprise. Vous pouvez aussi faire sonner la salle depuis votre téléphone.',
        ],
      },
      {
        titre: 'Donner un cadre aux exercices',
        texte: [
          'Un exercice sans limite visible s’étire ou se bâcle. Affichez la durée, puis utilisez le message à l’écran pour rappeler la consigne ou annoncer « plus que cinq minutes, préparez votre restitution ».',
        ],
      },
      {
        titre: 'Rattraper le retard du matin',
        texte: [
          'Si le premier apport déborde de dix minutes, la télécommande affiche dix minutes de retard et la nouvelle heure de fin. Raccourcissez un exercice de l’après-midi pendant la pause : le plan se recale et la journée finit à l’heure.',
          'Vous animez la même formation plusieurs fois ? Gardez le déroulé sur votre appareil et rechargez-le à la session suivante.',
        ],
      },
    ],
    faq: [
      ['Peut-on utiliser le minuteur en classe virtuelle ?', 'Oui. Partagez votre écran, ou envoyez le lien d’affichage dans la conversation : chaque stagiaire voit le même temps que vous.'],
      ['Le minuteur fonctionne-t-il sur un vidéoprojecteur ?', 'Oui. Ouvrez l’affichage dans un navigateur et appuyez sur F pour le plein écran. L’écran de l’ordinateur ne se met pas en veille pendant l’animation si le navigateur le permet.'],
    ],
  },
  {
    chemin: '/minuteur-reunion',
    menu: 'Minuteur pour réunion',
    titre: 'Minuteur pour réunion : un ordre du jour qui tient',
    description: 'Transformez l’ordre du jour en minuteur partagé : chaque sujet a son temps, visible de tous. Exemple de comité de direction de 2 h prêt à lancer. Gratuit.',
    reponse: 'Un minuteur de réunion attribue une durée à chaque point de l’ordre du jour et l’affiche à tous les participants. Avec Timer par INSUFFLE, on voit le sujet en cours, le suivant et l’heure de fin prévue, en salle comme en visio.',
    illustration: ['t-rituels-agiles', 'Six personnes échangent debout, en cercle, sous une grande horloge'],
    modele: 'codir',
    sections: [
      {
        titre: 'Mettre les décisions avant la fin',
        texte: [
          'Les décisions tombent souvent dans les cinq dernières minutes, quand la moitié de la salle regarde son téléphone. Réservez une session « Décisions et qui fait quoi », et protégez-la : si un sujet déborde, raccourcissez le suivant, pas celle-là.',
        ],
      },
      {
        titre: 'Rendre le dépassement visible',
        texte: [
          'Quand un sujet dépasse, l’écran passe au rouge et compte : +1:30, +2:00. Personne n’a à jouer le gendarme. Le groupe choisit en connaissance de cause de continuer ou de passer à la suite.',
        ],
      },
      {
        titre: 'Réunion hybride : le même temps pour tous',
        texte: [
          'Les participants à distance perdent vite le fil du rythme de la salle. Envoyez-leur le code : ils voient le même décompte, à la même seconde.',
        ],
      },
    ],
    faq: [
      ['Quelle durée donner à chaque sujet ?', 'Partez de la décision à prendre. Un point d’information tient en cinq à dix minutes, un sujet de fond en demande vingt-cinq à trente. Si le total dépasse la réunion, retirez un sujet plutôt que de tous les raccourcir.'],
      ['Peut-on ajouter un point en cours de réunion ?', 'Oui. Tapez « Point budget 10 » dans la télécommande : la session de dix minutes s’ajoute juste après le sujet en cours, sans arrêter le décompte.'],
    ],
  },
  {
    chemin: '/timer-visuel-en-ligne',
    menu: 'Timer visuel en ligne',
    titre: 'Timer visuel en ligne : voir le temps passer, en plein écran',
    description: 'Un timer visuel gratuit en plein écran : disque ou fond coloré qui se vide du vert au rouge. Lisible de loin, piloté depuis un téléphone, sans inscription.',
    reponse: 'Un timer visuel montre le temps restant par une surface colorée qui diminue, compréhensible sans lire les chiffres. Timer par INSUFFLE en propose cinq versions gratuites, à afficher en plein écran depuis n’importe quel navigateur.',
    illustration: ['t-lisible-du-fond-de-la-salle', 'Un public assis face à un grand écran affichant une horloge'],
    modele: 'focus',
    sections: [
      {
        titre: 'Cinq affichages, un seul réglage',
        texte: [
          'Le cadran est un disque qui se résorbe, comme sur un minuteur de table. Le plein écran transforme tout le fond en jauge : il descend et change de couleur, on le lit à l’autre bout d’un amphithéâtre. Les versions Horloge, Épuré et Halo sont plus discrètes, pour une table de réunion ou un partage d’écran.',
          'On passe de l’un à l’autre depuis la télécommande, même pendant le décompte.',
        ],
      },
      {
        titre: 'Pour quels publics',
        texte: [
          'Une surface qui diminue se comprend d’un coup d’œil. C’est utile avec des enfants qui ne lisent pas encore l’heure, avec des personnes qui évaluent difficilement le temps, et avec tout groupe absorbé par ce qu’il fait.',
        ],
      },
      {
        titre: 'Travailler par blocs',
        texte: [
          'Le modèle ci-dessous alterne quatre blocs de vingt-cinq minutes et des pauses de cinq. Choisissez « La suite démarre seule » et vous n’avez plus rien à toucher.',
        ],
      },
    ],
    faq: [
      ['Comment mettre le timer en plein écran ?', 'Ouvrez l’affichage et appuyez sur la touche F, ou cliquez sur l’icône en bas à droite. Échap pour revenir.'],
      ['Le timer continue-t-il si je change d’onglet ?', 'Oui. L’heure de fin est calculée, pas décomptée seconde par seconde : au retour, le temps affiché est exact.'],
    ],
  },
]

export const GUIDES = BRUTS.map((g) => typographier(g))

function typographier(v, cle) {
  if (typeof v === 'string') return ['chemin', 'modele'].includes(cle) ? v : insecable(v)
  if (Array.isArray(v)) return v.map((x) => typographier(x))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typographier(x, k)]))
  return v
}
