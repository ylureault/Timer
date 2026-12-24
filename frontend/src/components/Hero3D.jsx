import { useEffect, useRef, useState } from 'react'

/* Le dessin SVG est là dès le premier affichage, y compris sans JavaScript.
   La 3D se charge ensuite, quand la page est déjà utilisable, et prend sa place
   sans rien déplacer. */
export default function Hero3D({ children }) {
  const boite = useRef(null)
  const [prete, setPrete] = useState(false)

  useEffect(() => {
    if (navigator.connection?.saveData) return undefined
    let demonter = null
    let parti = false
    const charger = async () => {
      try {
        const essai = document.createElement('canvas')
        if (!essai.getContext('webgl2')) return
        const { default: monter } = await import('./Scene3D.js')
        if (parti) return
        demonter = monter(boite.current, {
          immobile: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        })
        setPrete(true)
      } catch { /* pas de WebGL : le dessin reste */ }
    }
    const attendre = window.requestIdleCallback || ((f) => setTimeout(f, 300))
    const annuler = window.cancelIdleCallback || clearTimeout
    const id = attendre(charger, { timeout: 2500 })
    return () => { parti = true; annuler(id); demonter?.() }
  }, [])

  return (
    <div className={`hero3d ${prete ? 'est-prete' : ''}`} role="img" aria-label="Un minuteur à disque coloré qui se vide, piloté depuis un téléphone">
      <div className="hero3d-dessin" aria-hidden="true">{children}</div>
      <div className="hero3d-scene" ref={boite} aria-hidden="true" />
    </div>
  )
}
