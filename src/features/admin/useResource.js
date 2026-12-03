import { useCallback, useEffect, useState } from 'react'
import { get, list } from '../../services/api.js'

/** Records of every collection a resource's `select` fields point at, keyed by
 *  collection name — so the list and the form can show a category NAME instead
 *  of the raw id they store. */
export function useRelated(fields) {
  const [related, setRelated] = useState({})

  useEffect(() => {
    const sources = [...new Set((fields || []).filter((f) => f.type === 'select' && f.from).map((f) => f.from))]
    if (!sources.length) return
    let alive = true
    Promise.all(sources.map((name) => list(name).catch(() => [])))
      .then((results) => {
        if (!alive) return
        setRelated(Object.fromEntries(sources.map((name, i) => [name, results[i]])))
      })
    return () => {
      alive = false
    }
  }, [fields])

  return related
}

/** One collection's records, with a reload hook for after a mutation. */
export function useRecords(collection) {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(() => {
    setLoading(true)
    list(collection)
      .then((rows) => {
        setRecords(Array.isArray(rows) ? rows : [])
        setError('')
      })
      .catch((err) => setError(String(err.message || err)))
      .finally(() => setLoading(false))
  }, [collection])

  useEffect(reload, [reload])

  return { records, loading, error, reload }
}

/**
 * One record, editable in place. `id === 'new'` starts an empty draft, so the
 * same form serves "create" and "edit" without a second screen.
 * `setRecord` is the local draft: the form writes into it and only the Save
 * button sends it to the server.
 */
export function useRecord(collection, id) {
  const isNew = id == null || id === 'new'
  const [record, setRecord] = useState(isNew ? {} : null)
  const [loading, setLoading] = useState(!isNew)
  const [error, setError] = useState('')

  const reload = useCallback(() => {
    if (isNew) {
      setRecord({})
      setLoading(false)
      return
    }
    setLoading(true)
    get(collection, id)
      .then((row) => {
        setRecord(row || {})
        setError('')
      })
      .catch((err) => setError(String(err.message || err)))
      .finally(() => setLoading(false))
  }, [collection, id, isNew])

  useEffect(reload, [reload])

  return { record, setRecord, loading, error, isNew, reload }
}
