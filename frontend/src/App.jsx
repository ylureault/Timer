import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Entete, Pied } from './components/Vitrine'
import { GUIDES } from './content/guides'
import useHead from './hooks/useHead'
import GuidePage from './pages/GuidePage'
import LandingPage from './pages/LandingPage'

// L'accueil et les guides sont pré-rendus ; les écrans applicatifs se chargent
// à la demande, pour que la première visite ne télécharge que l'utile.
const CreateTimer = lazy(() => import('./pages/CreateTimer'))
const TimerDisplay = lazy(() => import('./pages/TimerDisplay'))
const RemoteControl = lazy(() => import('./pages/RemoteControl'))
const EditTimer = lazy(() => import('./pages/EditTimer'))
const EspacePage = lazy(() => import('./pages/EspacePage'))

function Introuvable() {
  useHead({ titre: 'Page introuvable | Timer par INSUFFLE' })
  return (
    <div className="lp">
      <Entete />
      <main id="contenu" className="lp-introuvable">
        <h1>Cette page n’existe pas</h1>
        <p>L’adresse a peut-être été mal recopiée. Pour rejoindre un timer, il suffit de son code à six chiffres.</p>
        <a href="/" className="btn btn-primary btn-lg">Aller à l’accueil</a>
      </main>
      <Pied />
    </div>
  )
}

export default function App() {
  return (
    <Suspense fallback={<div className="attente"><div className="loader" /></div>}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        {GUIDES.map((g) => <Route key={g.chemin} path={g.chemin} element={<GuidePage key={g.chemin} guide={g} />} />)}
        <Route path="/create" element={<CreateTimer />} />
        <Route path="/timer/:code" element={<TimerDisplay />} />
        <Route path="/remote/:code" element={<RemoteControl />} />
        <Route path="/edit/:token" element={<EditTimer />} />
        <Route path="/espace/:cle" element={<EspacePage />} />
        <Route path="*" element={<Introuvable />} />
      </Routes>
    </Suspense>
  )
}
