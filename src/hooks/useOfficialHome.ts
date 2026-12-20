import { useEffect, useState } from 'react'
import { OFFICIAL_ORIGIN } from '../lib/hosts'

// Never put progress or account details in the probe. A working Firebase default
// host does not imply that the custom domain has a trusted certificate yet.
export function useOfficialHome() {
  const onOfficial = window.location.origin === OFFICIAL_ORIGIN
  const [ready, setReady] = useState(onOfficial)
  useEffect(() => {
    if (onOfficial) return
    let live = true
    const image = new Image()
    image.referrerPolicy = 'no-referrer'
    image.onload = () => {
      if (live && image.naturalWidth > 0) setReady(true)
    }
    image.src = OFFICIAL_ORIGIN + '/picbook/bichum-home-qr.png'
    return () => { live = false; image.onload = null }
  }, [onOfficial])
  return ready
}
