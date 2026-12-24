import React from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/inter/index.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import '@fontsource/poppins/latin-800.css'
import './styles/index.css'
import App from './App.jsx'

// Page ouverte avant une mise en ligne : ses fichiers n'existent plus, on recharge.
window.addEventListener('vite:preloadError', () => window.location.reload())

const racine = document.getElementById('root')
const app = <React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>

if (racine.firstElementChild) hydrateRoot(racine, app)
else createRoot(racine).render(app)
