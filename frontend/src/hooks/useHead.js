import { useEffect } from 'react'

const poser = (selecteur, attribut, valeur) => {
  const el = document.head.querySelector(selecteur)
  if (el && valeur) el.setAttribute(attribut, valeur)
}

/* Titre et balises d'une page quand on y arrive sans recharger. */
export default function useHead({ titre, description, chemin, indexable = false }) {
  useEffect(() => {
    if (titre) document.title = titre
    poser('meta[name="description"]', 'content', description)
    poser('meta[name="robots"]', 'content', indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow')
    if (chemin) poser('link[rel="canonical"]', 'href', `https://timer.insuffle.com${chemin}`)
  }, [titre, description, chemin, indexable])
}
