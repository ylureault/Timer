import { useCallback, useEffect, useRef, useState } from 'react'

/* Un message bref, avec une action facultative (« Annuler »). */
export function useToast() {
  const [toast, setToast] = useState(null)
  const minuterie = useRef(null)
  const dire = useCallback((texte, { action, surAction, erreur = false } = {}) => {
    clearTimeout(minuterie.current)
    setToast({ texte, action, surAction, erreur, cle: Date.now() })
    minuterie.current = setTimeout(() => setToast(null), action ? 6000 : 2200)
  }, [])
  useEffect(() => () => clearTimeout(minuterie.current), [])
  const noeud = (
    <div className="toasts" role="status" aria-live="polite">
      {toast && (
        <div key={toast.cle} className={`toast ${toast.erreur ? 'est-erreur' : ''}`}>
          <span>{toast.texte}</span>
          {toast.action && (
            <button type="button" onClick={() => { setToast(null); toast.surAction() }}>{toast.action}</button>
          )}
        </div>
      )}
    </div>
  )
  return { dire, noeud }
}

export async function copier(texte) {
  try {
    await navigator.clipboard.writeText(texte)
  } catch {
    const t = document.createElement('textarea')
    t.value = texte
    document.body.appendChild(t)
    t.select()
    document.execCommand('copy')
    t.remove()
  }
}
