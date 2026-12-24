// Écrit le HTML complet des pages publiques après le build. Les robots des
// moteurs d'IA n'exécutent pas JavaScript : sans cela ils verraient une page vide.
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const racine = join(import.meta.dirname, '..')
const dist = join(racine, 'dist')
const { llms, PAGES, rendre, SITE } = await import(join(racine, 'dist-ssr/entry-server.js'))
const gabarit = readFileSync(join(dist, 'index.html'), 'utf8')

const ech = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const remplacer = (html, motif, valeur) => {
  if (!motif.test(html)) throw new Error(`Gabarit : ${motif} introuvable`)
  return html.replace(motif, () => valeur)
}
const page = ({ titre, description, chemin, ld, contenu = '', indexable = true }) => {
  let h = gabarit
  h = remplacer(h, /<title>[^<]*<\/title>/, `<title>${ech(titre)}</title>`)
  for (const [cle, v] of [
    ['name="description"', description], ['property="og:title"', titre], ['property="og:description"', description],
    ['property="og:url"', SITE + chemin], ['name="robots"', indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'],
  ]) h = remplacer(h, new RegExp(`<meta ${cle} content="[^"]*" */?>`), `<meta ${cle} content="${ech(v)}" />`)
  h = remplacer(h, /<link rel="canonical"[^>]*>/, indexable ? `<link rel="canonical" href="${SITE}${chemin}" />` : '')
  const json = ld ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': ld }).replace(/</g, '\\u003c')}</script>` : ''
  h = remplacer(h, /<!--ld-->/, json)
  return remplacer(h, /<div id="root"><\/div>/, `<div id="root">${contenu}</div>`)
}

for (const p of PAGES) {
  const contenu = p.vide ? '' : rendre(p.chemin)
  if (!p.vide && !/<h1/.test(contenu)) throw new Error(`Pré-rendu vide : ${p.chemin}`)
  writeFileSync(join(dist, p.fichier), page({ ...p, contenu }))
}
// Coquille des écrans applicatifs : jamais indexée.
writeFileSync(join(dist, 'app.html'), page({
  titre: 'Timer par INSUFFLE', description: 'Minuteur partagé pour ateliers, formations et réunions.', chemin: '/', indexable: false,
}))

const jour = new Date().toISOString().slice(0, 10)
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map((p) => `  <url><loc>${SITE}${p.chemin}</loc><lastmod>${jour}</lastmod></url>`).join('\n')}
</urlset>
`)
writeFileSync(join(dist, 'llms.txt'), llms())
rmSync(join(racine, 'dist-ssr'), { recursive: true, force: true })
console.log(`Pré-rendu : ${PAGES.length} pages, sitemap.xml, llms.txt`)
