import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchCaptcha } from '../../services/securityApi.js'

// One CAPTCHA challenge, kept in React state: the challenge the server issued,
// the visitor's checkbox state, and a refresh that throws the old one away.
//
// The answer is never checked in the browser — it travels with the form and the
// server burns the challenge. This hook only makes sure a fresh challenge is on
// screen and that the form cannot be sent without the checkbox ticked.
export default function useCaptcha() {
  const [challenge, setChallenge] = useState(null)
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    setAnswer('')
    try {
      const data = await fetchCaptcha()
      if (alive.current) setChallenge(data)
    } catch {
      if (alive.current) {
        setChallenge(null)
        setError('Не вдалося завантажити перевірку. Натисніть «Оновити».')
      }
    } finally {
      if (alive.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  /** A challenge is single-use: after a failed attempt a new one is required. */
  const reset = useCallback(() => {
    refresh()
  }, [refresh])

  return {
    challenge,
    answer,
    setAnswer,
    loading,
    error,
    refresh,
    reset,
    ready: Boolean(challenge && String(answer) === '1'),
  }
}