import React from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'
import App from './App.jsx'

export { llms, PAGES, SITE } from './content/seo'
export const rendre = (chemin) => renderToString(
  <React.StrictMode><StaticRouter location={chemin}><App /></StaticRouter></React.StrictMode>
)
