// The visitor's balance — ONE source of truth for every screen that shows money.
//
// The header, the cabinet, the payments page and the «Просунути» dialog all
// read the same balance, so a top-up or a promotion paid from it updates every
// one of them at once instead of each keeping its own copy.
//
// Nothing is cached in the browser: the balance and its history are read from
// the account on the server (see src/services/walletApi.js), and the store only
// holds what the last request answered.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  getMyWallet,
  listMyTransactions,
  listMyTopupRequests,
  requestTopUp as requestTopUpApi,
  claimTopupRequest,
  cancelTopupRequest,
} from '../services/walletApi.js'
import { listMyPayments, claimPayment, cancelPayment } from '../services/paymentsApi.js'
import { getPromotionSettings } from '../services/promotionsApi.js'
import { promotionFromSettings } from '../lib/wallet.js'
import { useAuth } from './authStore.jsx'

const WalletContext = createContext(null)

export function WalletProvider({ children }) {
  const { user } = useAuth()
  const [wallet, setWallet] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [topupRequests, setTopupRequests] = useState([])
  const [payments, setPayments] = useState([])
  const [promotion, setPromotion] = useState(null)
  const [loading, setLoading] = useState(false)
  const [txLoading, setTxLoading] = useState(false)
  const [error, setError] = useState('')

  // The balance, the totals and the promotion running right now.
  const refresh = useCallback(async () => {
    if (!user) {
      setWallet(null)
      setTransactions([])
      return null
    }
    setLoading(true)
    try {
      const data = await getMyWallet()
      setWallet(data)
      setPromotion(data?.activePromotion || null)
      setError('')
      return data
    } catch (err) {
      setError(err?.message || 'Не вдалося завантажити баланс')
      return null
    } finally {
      setLoading(false)
    }
  }, [user])

  // The whole history — top-ups, bonuses and expenses, newest first.
  const refreshTransactions = useCallback(async () => {
    if (!user) {
      setTransactions([])
      return []
    }
    setTxLoading(true)
    try {
      const rows = await listMyTransactions()
      const list = Array.isArray(rows) ? rows : []
      setTransactions(list)
      return list
    } catch (err) {
      setError(err?.message || 'Не вдалося завантажити історію')
      return []
    } finally {
      setTxLoading(false)
    }
  }, [user])

  // The bonus a top-up earns is the owner's ONE campaign in `promotionSettings`
  // («+2 % до поповнення») — the very row the server reads when it credits the
  // money. Reading that row here means the badge on the balance card can never
  // promise a percentage the server would not pay.
  const refreshPromotion = useCallback(async () => {
    try {
      const settings = await getPromotionSettings()
      setPromotion(promotionFromSettings(settings))
    } catch {
      // A missing campaign is not an error — the form simply has no bonus.
      setPromotion(null)
    }
  }, [])

  // The visitor's own top-up requests: money that is on its way but not on the
  // balance yet. Without them a transfer already made would look lost.
  const refreshRequests = useCallback(async () => {
    if (!user) {
      setTopupRequests([])
      return []
    }
    try {
      const rows = await listMyTopupRequests()
      const list = Array.isArray(rows) ? rows : []
      setTopupRequests(list)
      return list
    } catch {
      return []
    }
  }, [user])

  // The visitor's own CARD payments — an order or a promotion the balance could
  // not cover. Same reason as the top-ups: a transfer already made must be
  // visible, or the buyer thinks the money vanished.
  const refreshPayments = useCallback(async () => {
    if (!user) {
      setPayments([])
      return []
    }
    try {
      const rows = await listMyPayments()
      const list = Array.isArray(rows) ? rows : []
      setPayments(list)
      return list
    } catch {
      return []
    }
  }, [user])

  useEffect(() => {
    if (!user) {
      setWallet(null)
      setTransactions([])
      setTopupRequests([])
      setPayments([])
      return
    }
    refresh()
    refreshTransactions()
    refreshRequests()
    refreshPayments()
  }, [user, refresh, refreshTransactions, refreshRequests, refreshPayments])

  useEffect(() => {
    refreshPromotion()
  }, [refreshPromotion])

  // Ask for a top-up. The server freezes the amount and the bonus on the request
  // and answers with the card to transfer to — the balance itself does not move
  // until the owner confirms the arrival. The balance is a wallet for promotion
  // only, so a top-up is never attached to an order.
  const requestTopUp = useCallback(
    async ({ amount, method }) => {
      const result = await requestTopUpApi({ amount, method })
      await Promise.all([refresh(), refreshRequests()])
      return result
    },
    [refresh, refreshRequests]
  )

  // «Я переказав(ла)» — the request moves into the owner's queue.
  const claimRequest = useCallback(
    async (id) => {
      const row = await claimTopupRequest(id)
      await Promise.all([refresh(), refreshRequests()])
      return row
    },
    [refresh, refreshRequests]
  )

  const cancelRequest = useCallback(
    async (id) => {
      const row = await cancelTopupRequest(id)
      await Promise.all([refresh(), refreshRequests()])
      return row
    },
    [refresh, refreshRequests]
  )

  // «Я переказав(ла)» on a card payment for an order or a promotion. The slip
  // the buyer attached travels with the confirmation, so the owner opens it on
  // the same screen where the payment is decided.
  const claimPaymentRequest = useCallback(
    async (id, receiptUrl = '') => {
      const row = await claimPayment(id, receiptUrl)
      await Promise.all([refresh(), refreshPayments()])
      return row
    },
    [refresh, refreshPayments]
  )

  const cancelPaymentRequest = useCallback(
    async (id) => {
      const row = await cancelPayment(id)
      await Promise.all([refresh(), refreshPayments()])
      return row
    },
    [refresh, refreshPayments]
  )

  // Called after a promotion is paid from the balance, so the header and the
  // payments page show the money that just left.
  const applySpend = useCallback(
    async (result) => {
      if (result?.wallet) {
        setWallet((prev) => ({
          ...(prev || {}),
          balance: Number(result.wallet.balance) || 0,
          updatedAt: result.wallet.updatedAt || null,
        }))
      }
      await Promise.all([refresh(), refreshTransactions()])
    },
    [refresh, refreshTransactions]
  )

  const value = useMemo(
    () => ({
      wallet,
      balance: Math.max(0, Number(wallet?.balance) || 0),
      currency: wallet?.currency || 'UAH',
      updatedAt: wallet?.updatedAt || null,
      totals: wallet?.totals || { topups: 0, bonus: 0, expenses: 0, refunds: 0 },
      pending: wallet?.pending || { count: 0, amount: 0, credited: 0 },
      transactions,
      topupRequests,
      payments,
      promotion,
      loading,
      transactionsLoading: txLoading,
      error,
      refresh,
      refreshTransactions,
      refreshRequests,
      refreshPayments,
      refreshPromotion,
      requestTopUp,
      claimRequest,
      cancelRequest,
      claimPaymentRequest,
      cancelPaymentRequest,
      applySpend,
    }),
    [
      wallet,
      transactions,
      topupRequests,
      payments,
      promotion,
      loading,
      txLoading,
      error,
      refresh,
      refreshTransactions,
      refreshRequests,
      refreshPayments,
      refreshPromotion,
      requestTopUp,
      claimRequest,
      cancelRequest,
      claimPaymentRequest,
      cancelPaymentRequest,
      applySpend,
    ]
  )

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
}

export function useWallet() {
  const context = useContext(WalletContext)
  if (!context) throw new Error('useWallet must be used inside WalletProvider')
  return context
}
