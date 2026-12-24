import { useEffect, useState } from 'react'

export type Registration = { registration: 'open' | 'invite'; turnstile: string | null }
const closed: Registration = { registration: 'invite', turnstile: null }
let cached: Promise<Registration> | undefined

// Read once per page load. A failure falls back to invite-only copy, and the
// server still enforces the real mode and Turnstile.
export function registrationConfig() {
  cached ??= fetch('/api/auth/config', { cache: 'no-store' })
    .then((response) => (response.ok ? (response.json() as Promise<Registration>) : closed))
    .catch(() => {
      cached = undefined
      return closed
    })
  return cached
}

export function useRegistration() {
  const [config, setConfig] = useState<Registration | null>(null)
  useEffect(() => {
    let active = true
    void registrationConfig().then((value) => {
      if (active) setConfig(value)
    })
    return () => {
      active = false
    }
  }, [])
  return config
}
