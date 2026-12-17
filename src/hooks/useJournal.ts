import { useCallback, useEffect, useState } from 'react'

type Result<T> = { status: 'ready'; data: T } | { status: 'error' }

// A repository may still settle after a route change or a retry.
export function requestJournal<T>(read: () => Promise<T>, publish: (result: Result<T>) => void) {
  let active = true
  void read().then(
    (data) => {
      if (active) publish({ status: 'ready', data })
    },
    () => {
      if (active) publish({ status: 'error' })
    },
  )
  return () => {
    active = false
  }
}

export function useJournal<T>(read: () => Promise<T>) {
  const [result, setResult] = useState<Result<T>>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => requestJournal(read, setResult), [read, attempt])
  const retry = useCallback(() => {
    setResult(undefined)
    setAttempt((value) => value + 1)
  }, [])
  return { result, retry }
}
