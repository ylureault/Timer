import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/* Encodé dans le navigateur : aucun service tiers ne voit passer le code. */
export default function QrCode({ url, alt, taille = 180 }) {
  const [src, setSrc] = useState(null)
  useEffect(() => {
    let vivant = true
    QRCode.toDataURL(url, {
      width: taille * 2, margin: 1, errorCorrectionLevel: 'M',
      color: { dark: '#0c1629', light: '#ffffff' },
    }).then((d) => vivant && setSrc(d)).catch(() => {})
    return () => { vivant = false }
  }, [url, taille])
  return src
    ? <img className="qr" src={src} alt={alt} width={taille} height={taille} />
    : <span className="qr qr-attente" style={{ width: taille, height: taille }} />
}
