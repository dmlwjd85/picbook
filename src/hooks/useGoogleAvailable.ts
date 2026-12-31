import { useEffect, useState } from 'react'
import { getPicbookAuth } from '../lib/firebase'
import { googleAvailable } from '../lib/googleAvailability'

export function useGoogleAvailable() {
  const [available, setAvailable] = useState<boolean | null>(null)
  useEffect(() => {
    const auth = getPicbookAuth()
    if (!auth) return
    let mounted = true
    void googleAvailable(auth.config.apiKey, !!auth.emulatorConfig).then(ok => {
      if (mounted) setAvailable(ok)
    })
    return () => { mounted = false }
  }, [])
  return available
}
