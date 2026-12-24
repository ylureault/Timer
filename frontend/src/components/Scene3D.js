import {
  AmbientLight, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry,
  Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, Scene, Shape, ShapeGeometry, SRGBColorSpace, TorusGeometry, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/* Le minuteur en volume de la page d'accueil. Un cadran se vide, passe du vert
   au rouge, puis la session suivante prend le relais : c'est le produit, montré
   en vingt secondes. */
const NAVY = '#0c1629'
const SESSIONS = [
  { nom: 'Tour de table', min: 15, couleur: '#1f3a8b' },
  { nom: 'Idéation', min: 30, couleur: '#0e7490' },
  { nom: 'Pause', min: 10, couleur: '#94a3b8' },
  { nom: 'Plan d’action', min: 20, couleur: '#7c3aed' },
]
const DUREE = 13 // secondes par session
const RECHARGE = 1.1

const rectangleArrondi = (l, h, r) => {
  const f = new Shape()
  const x = -l / 2
  const y = -h / 2
  f.moveTo(x + r, y)
  f.lineTo(x + l - r, y); f.quadraticCurveTo(x + l, y, x + l, y + r)
  f.lineTo(x + l, y + h - r); f.quadraticCurveTo(x + l, y + h, x + l - r, y + h)
  f.lineTo(x + r, y + h); f.quadraticCurveTo(x, y + h, x, y + h - r)
  f.lineTo(x, y + r); f.quadraticCurveTo(x, y, x + r, y)
  return f
}

const secteur = (part, rayon) => {
  const f = new Shape()
  f.moveTo(0, 0)
  const pas = Math.max(3, Math.ceil(96 * part))
  for (let k = 0; k <= pas; k++) {
    const a = Math.PI / 2 - (k / pas) * part * Math.PI * 2
    f.lineTo(Math.cos(a) * rayon, Math.sin(a) * rayon)
  }
  return new ExtrudeGeometry(f, { depth: 0.07, bevelEnabled: false, curveSegments: 1 })
}

const teinte = (reste) => (reste > 0.5 ? 34 + 112 * ((reste - 0.5) / 0.5) : 34 * (reste / 0.5)) / 360

export default function monter(boite, { immobile = false } = {}) {
  const rendu = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
  rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  rendu.outputColorSpace = SRGBColorSpace
  rendu.shadowMap.enabled = true
  rendu.shadowMap.type = PCFSoftShadowMap
  boite.appendChild(rendu.domElement)

  const scene = new Scene()
  const pmrem = new PMREMGenerator(rendu)
  const ambiance = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = ambiance
  scene.environmentIntensity = 0.55
  const camera = new PerspectiveCamera(30, 1, 0.1, 50)

  scene.add(new AmbientLight('#ffffff', 0.5))
  const soleil = new DirectionalLight('#fff6df', 2.3)
  soleil.position.set(-3.5, 5, 6)
  soleil.castShadow = true
  soleil.shadow.mapSize.set(1024, 1024)
  soleil.shadow.radius = 7
  soleil.shadow.bias = -0.0004
  Object.assign(soleil.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 })
  scene.add(soleil)

  const monde = new Group()
  scene.add(monde)
  const plastique = (color, plus) => new MeshPhysicalMaterial({ color, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.25, ...plus })
  const poser = (geo, mat, parent, { x = 0, y = 0, z = 0, projette = true } = {}) => {
    const m = new Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = projette
    m.receiveShadow = true
    parent.add(m)
    return m
  }

  // --- Le minuteur ---
  const minuteur = new Group()
  minuteur.position.set(-0.25, 0.32, 0)
  monde.add(minuteur)
  const R = 1.32
  const corps = poser(new ExtrudeGeometry(rectangleArrondi(3.36, 3.36, 0.72), {
    depth: 0.5, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 6, curveSegments: 20,
  }), plastique(NAVY), minuteur, { z: -0.6 })
  corps.castShadow = true
  poser(new CylinderGeometry(R + 0.1, R + 0.1, 0.06, 96), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.62 }), minuteur, { z: 0, projette: false }).rotation.x = Math.PI / 2
  poser(new TorusGeometry(R + 0.12, 0.055, 16, 120), plastique('#ffde59'), minuteur, { z: 0.03 })

  const matSecteur = new MeshStandardMaterial({ roughness: 0.5 })
  const disque = poser(secteur(1, R - 0.02), matSecteur, minuteur, { z: 0.035 })

  const matTrait = new MeshStandardMaterial({ color: NAVY, roughness: 0.6 })
  for (let k = 0; k < 60; k++) {
    const grand = k % 5 === 0
    const a = (k / 60) * Math.PI * 2
    const l = grand ? 0.2 : 0.1
    const t = poser(new BoxGeometry(grand ? 0.034 : 0.016, l, 0.012), matTrait, minuteur, {
      x: Math.sin(a) * (R - l / 2 - 0.05), y: Math.cos(a) * (R - l / 2 - 0.05), z: 0.112, projette: false,
    })
    t.rotation.z = -a
  }
  const aiguille = new Group()
  aiguille.position.z = 0.15
  minuteur.add(aiguille)
  poser(new BoxGeometry(0.05, R - 0.1, 0.05), matTrait, aiguille, { y: (R - 0.1) / 2 })
  const moyeu = poser(new CylinderGeometry(0.17, 0.19, 0.16, 48), plastique('#ffde59'), minuteur, { z: 0.19 })
  moyeu.rotation.x = Math.PI / 2
  for (const x of [-0.95, 0.95]) poser(new CylinderGeometry(0.13, 0.17, 0.26, 32), plastique('#ffde59'), minuteur, { x, y: -1.86, z: -0.32 })

  // --- Le téléphone qui pilote ---
  const telephone = new Group()
  telephone.position.set(1.62, -0.72, 1.0)
  telephone.rotation.set(-0.08, -0.36, -0.1)
  monde.add(telephone)
  poser(new ExtrudeGeometry(rectangleArrondi(1.12, 2.16, 0.2), {
    depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 14,
  }), plastique('#f7f5ee', { roughness: 0.22 }), telephone, { z: -0.12 })
  const toile = document.createElement('canvas')
  toile.width = 512
  toile.height = 1016
  const c = toile.getContext('2d')
  const texture = new CanvasTexture(toile)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = rendu.capabilities.getMaxAnisotropy()
  const geoEcran = new ShapeGeometry(rectangleArrondi(1.05, 2.08, 0.17), 14)
  const uv = geoEcran.attributes.uv
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 1.05 + 0.5, uv.getY(k) / 2.08 + 0.5)
  const ecran = new Mesh(geoEcran, new MeshBasicMaterial({ map: texture, toneMapped: false }))
  ecran.position.z = 0.001
  telephone.add(ecran)

  const arrondi = (x, y, l, h, r, fond) => { c.fillStyle = fond; c.beginPath(); c.roundRect(x, y, l, h, r); c.fill() }
  const texte = (t, y, taille, poids, couleur) => {
    c.font = `${poids} ${taille}px Poppins, system-ui, sans-serif`
    c.fillStyle = couleur
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(t, 256, y)
  }
  const dessiner = (s, minutes, reste, coul) => {
    arrondi(0, 0, 512, 1016, 0, '#f6f5f0')
    arrondi(196, 26, 120, 26, 13, NAVY)
    texte(s.nom, 170, 48, 700, NAVY)
    texte(String(minutes), 340, 208, 700, NAVY)
    texte(minutes > 1 ? 'minutes' : 'minute', 474, 40, 500, '#5b6675')
    arrondi(56, 540, 400, 24, 12, '#e0ddd2')
    if (reste > 0.03) arrondi(56, 540, 400 * reste, 24, 12, coul)
    arrondi(56, 624, 400, 150, 44, '#ffde59')
    arrondi(228, 664, 20, 70, 7, NAVY)
    arrondi(264, 664, 20, 70, 7, NAVY)
    for (const [x, t] of [[56, '+1 min'], [266, 'Suivant']]) {
      arrondi(x, 800, 190, 108, 34, '#d9e0f5')
      c.font = '600 40px Poppins, system-ui, sans-serif'
      c.fillStyle = '#1f3a8b'
      c.fillText(t, x + 95, 856)
    }
    texture.needsUpdate = true
  }

  // --- Le déroulé, en blocs ---
  const blocs = SESSIONS.map((s, k) => {
    const l = 0.42 + s.min / 40
    const g = new ExtrudeGeometry(rectangleArrondi(l, 0.34, 0.12), {
      depth: 0.24, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 10,
    })
    const m = poser(g, plastique(s.couleur), monde, { y: -2.12, z: 0.35 })
    m.userData.l = l + 0.16
    m.userData.k = k
    return m
  })
  let x = -2.15
  blocs.forEach((b) => { b.position.x = x + b.userData.l / 2; x += b.userData.l })

  // Ombre au sol, douce
  const sol = document.createElement('canvas')
  sol.width = sol.height = 128
  const cs = sol.getContext('2d')
  const deg = cs.createRadialGradient(64, 64, 4, 64, 64, 64)
  deg.addColorStop(0, 'rgba(12,22,41,.34)')
  deg.addColorStop(1, 'rgba(12,22,41,0)')
  cs.fillStyle = deg
  cs.fillRect(0, 0, 128, 128)
  const ombre = new Mesh(new PlaneGeometry(5.2, 1.1), new MeshBasicMaterial({ map: new CanvasTexture(sol), transparent: true, depthWrite: false, toneMapped: false }))
  ombre.position.set(0.05, -2.36, -0.4)
  monde.add(ombre)

  const cadrer = () => {
    const l = boite.clientWidth
    const h = boite.clientHeight
    if (!l || !h) return
    rendu.setSize(l, h, false)
    camera.aspect = l / h
    camera.position.set(0, 0.05, 10.2 * Math.max(1, 1.02 / camera.aspect))
    camera.lookAt(0, -0.18, 0)
    camera.updateProjectionMatrix()
  }

  let numero = 0
  let depuis = 0
  let dernierPas = -1
  let minutesVues = null
  const vise = { x: 0, y: 0 }
  const ici = { x: 0, y: 0 }
  const teinteCourante = new Color()

  const peindre = (t) => {
    if (t - depuis > DUREE + RECHARGE) { depuis = t; numero = (numero + 1) % SESSIONS.length }
    const ecoule = t - depuis
    const s = SESSIONS[numero]
    // Recharge : le disque se regarnit d'un geste au lieu de sauter.
    const reste = ecoule < RECHARGE && t > RECHARGE
      ? 1 - (1 - ecoule / RECHARGE) ** 3
      : Math.max(0, 1 - Math.max(0, ecoule - RECHARGE) / DUREE)
    const pas = Math.round(reste * 360)
    if (pas !== dernierPas) {
      dernierPas = pas
      disque.geometry.dispose()
      disque.visible = reste > 0.004
      if (disque.visible) disque.geometry = secteur(Math.min(reste, 0.9999), R - 0.02)
      matSecteur.color.copy(teinteCourante.setHSL(teinte(reste), 0.62 + 0.2 * Math.max(0, 1 - Math.abs(reste - 0.55) / 0.45), 0.37 + 0.09 * Math.max(0, 1 - Math.abs(reste - 0.55) / 0.45), SRGBColorSpace))
      aiguille.rotation.z = -reste * Math.PI * 2
      const minutes = Math.max(1, Math.ceil(s.min * reste))
      if (minutes !== minutesVues) {
        minutesVues = minutes
        dessiner(s, minutes, reste, `#${teinteCourante.getHexString()}`)
      }
    }
    blocs.forEach((b, k) => {
      const actif = k === numero
      b.position.y += ((actif ? -1.98 + Math.sin(t * 3) * 0.02 : -2.12) - b.position.y) * 0.12
      b.scale.setScalar(b.scale.x + ((actif ? 1.1 : 1) - b.scale.x) * 0.12)
    })
    ici.x += (vise.x - ici.x) * 0.055
    ici.y += (vise.y - ici.y) * 0.055
    monde.rotation.set(0.05 + ici.y * 0.14, 0.24 + ici.x * 0.34 + Math.sin(t * 0.5) * 0.045, 0)
    minuteur.position.y = 0.32 + Math.sin(t * 0.9) * 0.035
    telephone.position.y = -0.72 + Math.sin(t * 1.1 + 1.4) * 0.06
    telephone.rotation.z = -0.1 + Math.sin(t * 0.8) * 0.018
    rendu.render(scene, camera)
  }

  let trame = 0
  let visible = true
  let temps = 0
  let avant = 0
  const boucle = (maintenant) => {
    trame = requestAnimationFrame(boucle)
    // Un onglet revenu au premier plan reprend, il ne rattrape pas.
    temps += Math.min(0.05, (maintenant - avant) / 1000)
    avant = maintenant
    peindre(temps)
  }
  const reprendre = () => {
    cancelAnimationFrame(trame)
    if (immobile || !visible || document.hidden) return
    avant = performance.now()
    trame = requestAnimationFrame(boucle)
  }

  const bouger = (e) => {
    vise.x = (e.clientX / window.innerWidth) * 2 - 1
    vise.y = (e.clientY / window.innerHeight) * 2 - 1
  }
  const vue = new IntersectionObserver(([e]) => { visible = e.isIntersecting; reprendre() })
  const taille = new ResizeObserver(() => { cadrer(); peindre(immobile ? 5 : temps) })

  cadrer()
  document.fonts?.ready.then(() => { minutesVues = null; dernierPas = -1; peindre(immobile ? 5 : temps) })
  peindre(immobile ? 5 : 0)
  taille.observe(boite)
  vue.observe(boite)
  document.addEventListener('visibilitychange', reprendre)
  if (!immobile) window.addEventListener('pointermove', bouger, { passive: true })

  return () => {
    cancelAnimationFrame(trame)
    vue.disconnect()
    taille.disconnect()
    document.removeEventListener('visibilitychange', reprendre)
    window.removeEventListener('pointermove', bouger)
    scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.() })
    ambiance.dispose()
    pmrem.dispose()
    rendu.dispose()
    rendu.domElement.remove()
  }
}
