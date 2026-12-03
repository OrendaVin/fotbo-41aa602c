// State for the buyer ↔ seller chat.
//
// One hook owns everything the chat page needs: the visitor's thread list, the
// open thread with its messages, sending, and the read mark. Nothing is kept in
// localStorage — every message comes from the server, which also runs the
// content filter (src/lib/messageFilter.js) before storing anything.
//
// The threads refresh on a short timer and when the tab regains focus, so a
// reply from the other side appears without a manual reload.
//
// Now supports: media attachments (photos/videos), emoji reactions.

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../../store/authStore.jsx'
import * as chatApi from '../../services/chatApi.js'

const LIST_POLL_MS = 15000
const THREAD_POLL_MS = 8000

export default function useConversations(activeId) {
  const { user } = useAuth()

  const [conversations, setConversations] = useState([])
  const [listLoading, setListLoading] = useState(true)
  const [thread, setThread] = useState(null)
  const [threadLoading, setThreadLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  // The last message the server had to mask — the composer shows what was removed.
  const [lastBlocked, setLastBlocked] = useState(null)

  const activeIdRef = useRef(activeId)
  useEffect(() => {
    activeIdRef.current = activeId
  }, [activeId])

  const loadList = useCallback(
    async ({ quiet = false } = {}) => {
      if (!user) {
        setConversations([])
        setListLoading(false)
        return
      }
      if (!quiet) setListLoading(true)
      try {
        const rows = await chatApi.listConversations()
        setConversations(rows)
        if (!quiet) setError('')
      } catch (err) {
        if (!quiet) setError(err.message)
      } finally {
        if (!quiet) setListLoading(false)
      }
    },
    [user]
  )

  const loadThread = useCallback(
    async (id, { quiet = false } = {}) => {
      if (!id) {
        setThread(null)
        return
      }
      if (!quiet) setThreadLoading(true)
      try {
        const data = await chatApi.getConversation(id)
        setThread(data)
        if (!quiet) {
          setError('')
          // Opening a thread clears its unread counter for this side.
          chatApi
            .markConversationRead(id)
            .then(() => loadList({ quiet: true }))
            .catch(() => {})
        }
      } catch (err) {
        if (!quiet) {
          setThread(null)
          setError(err.message)
        }
      } finally {
        if (!quiet) setThreadLoading(false)
      }
    },
    [loadList]
  )

  useEffect(() => {
    loadList()
  }, [loadList])

  useEffect(() => {
    setLastBlocked(null)
    loadThread(activeId)
  }, [activeId, loadThread])

  // Live refresh — the other side's reply shows up on its own.
  useEffect(() => {
    if (!user) return undefined
    const timer = setInterval(() => {
      loadList({ quiet: true })
      if (activeIdRef.current) loadThread(activeIdRef.current, { quiet: true })
    }, LIST_POLL_MS)
    return () => clearInterval(timer)
  }, [user, loadList, loadThread])

  useEffect(() => {
    if (!user) return undefined
    const onFocus = () => {
      loadList({ quiet: true })
      if (activeIdRef.current) loadThread(activeIdRef.current, { quiet: true })
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [user, loadList, loadThread])

  const send = useCallback(
    async (text, media = []) => {
      const id = activeIdRef.current
      if (!id) return null
      setSending(true)
      try {
        const result = await chatApi.sendMessage(id, text, media)
        const message = result?.message || result
        setThread((prev) =>
          prev ? { ...prev, messages: [...(prev.messages || []), message] } : prev
        )
        setLastBlocked(
          message?.blocked ? { text: message.text, reason: message.blockedReason } : null
        )
        setError('')
        loadList({ quiet: true })
        return message
      } catch (err) {
        setError(err.message)
        throw err
      } finally {
        setSending(false)
      }
    },
    [loadList]
  )

  const react = useCallback(
    async (messageId, emoji) => {
      const id = activeIdRef.current
      if (!id) return
      try {
        const result = await chatApi.addReaction(id, messageId, emoji)
        // Update the thread with the new reaction
        setThread((prev) => {
          if (!prev) return prev
          const messages = prev.messages.map((msg) => {
            if (String(msg.id) === String(messageId)) {
              return { ...msg, reactions: result.reactions || msg.reactions || [] }
            }
            return msg
          })
          return { ...prev, messages }
        })
      } catch {
        // Silently fail
      }
    },
    []
  )

  const reload = useCallback(() => {
    loadList()
    if (activeIdRef.current) loadThread(activeIdRef.current)
  }, [loadList, loadThread])

  return {
    user,
    conversations,
    listLoading,
    thread,
    threadLoading,
    sending,
    error,
    lastBlocked,
    send,
    react,
    reload,
  }
}