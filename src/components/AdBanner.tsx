import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

type Props = {
  slot: string | undefined
}

const CLIENT_ID = import.meta.env.VITE_ADSENSE_CLIENT_ID as string | undefined

function loadAdsenseScript(clientId: string) {
  if (document.querySelector('script[data-adsbygoogle]')) return
  const script = document.createElement('script')
  script.async = true
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${clientId}`
  script.crossOrigin = 'anonymous'
  script.dataset.adsbygoogle = 'true'
  document.head.appendChild(script)
}

export function AdBanner({ slot }: Props) {
  const insRef = useRef<HTMLModElement>(null)

  useEffect(() => {
    if (!CLIENT_ID || !slot) return
    loadAdsenseScript(CLIENT_ID)
    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
    } catch {
      // adsbygoogle.js chưa sẵn sàng — bỏ qua, không ảnh hưởng phần còn lại của trang.
    }
  }, [slot])

  if (!CLIENT_ID || !slot) {
    if (import.meta.env.DEV) {
      return <div className="ad-slot ad-slot-placeholder">Quảng cáo (chưa cấu hình AdSense)</div>
    }
    return null
  }

  return (
    <div className="ad-slot">
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={CLIENT_ID}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  )
}
