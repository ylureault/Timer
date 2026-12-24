import { insecable } from '../utils/sessions'

export const FAQ = [
  {
    q: 'Faut-il créer un compte pour utiliser le timer ?',
    a: 'Non. Vous composez votre déroulé, vous cliquez sur « Créer le timer » et vous recevez un code à six chiffres. Il n’y a ni inscription, ni mot de passe, ni carte bancaire.',
  },
  {
    q: 'Est-ce vraiment gratuit ?',
    a: 'Oui, entièrement. Il n’y a pas de version payante, pas de limite sur le nombre de timers et pas de fonction réservée. Le timer est offert par INSUFFLE, cabinet de facilitation.',
  },
  {
    q: 'Peut-on modifier le déroulé pendant que le timer tourne ?',
    a: 'Oui. Depuis la télécommande ou l’écran projeté, vous ajoutez une session, changez une durée, déplacez ou supprimez une étape. Le décompte en cours continue et tous les écrans se mettent à jour aussitôt.',
  },
  {
    q: 'Comment les participants voient-ils le temps restant ?',
    a: 'Vous projetez l’affichage dans la salle ou vous partagez votre écran en visio. Chacun peut aussi ouvrir le timer sur son propre appareil en tapant le code à six chiffres.',
  },
  {
    q: 'Le timer fonctionne-t-il à distance et en hybride ?',
    a: 'Oui. Toute personne qui ouvre le lien voit le même temps, dans la salle comme à distance. Un navigateur récent suffit, sur ordinateur, tablette ou téléphone.',
  },
  {
    q: 'Que se passe-t-il quand une session déborde ?',
    a: 'En mode manuel, l’écran passe au rouge et compte le dépassement, par exemple +2:14. La télécommande indique la nouvelle heure de fin et votre retard sur le plan. En mode automatique, la session suivante démarre seule.',
  },
  {
    q: 'Combien de temps mon timer est-il conservé ?',
    a: 'Un timer inutilisé pendant plus de sept jours est supprimé. Rangé dans un espace, il reste disponible tant que l’espace sert au moins une fois tous les six mois. Vos déroulés favoris peuvent aussi être gardés sur votre appareil.',
  },
].map(({ q, a }) => ({ q: insecable(q), a: insecable(a) }))
