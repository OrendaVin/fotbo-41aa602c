// What the dashboard shows, derived from the collections the site actually
// reads. Pure functions only — Dashboard.jsx fetches, this file decides what
// the numbers mean, so the rules stay in one readable place.
import { money, plural, statusField, STATUS_TONES } from './adminNav.js'
// «Банерна реклама» owns every banner screen now, so the dashboard's links point
// into its tabs instead of the six doors the advertising used to have.
import { bannerAdsPath } from './bannerAdsNav.js'
import { normalizePromotionSettings } from '../../lib/promotions.js'
import { adBannerStatus } from '../../lib/adBanners.js'

const rows = (data, key) => (Array.isArray(data?.[key]) ? data[key] : [])

// Every catalog section a listing can live in, with the URL segment its product
// pages use. One list, so the dashboard, the moderation queue and the "open on
// site" link can never disagree about where a product is.
export const PRODUCT_SECTIONS = [
  { collection: 'boxes', basePath: '/box' },
  { collection: 'pallets', basePath: '/pallet' },
  { collection: 'electronics', basePath: '/electronics' },
  { collection: 'clothing', basePath: '/clothing' },
  { collection: 'shoes', basePath: '/shoes' },
  { collection: 'furniture', basePath: '/furniture' },
  { collection: 'cars', basePath: '/cars' },
  { collection: 'realestate', basePath: '/realestate' },
  { collection: 'services', basePath: '/services' },
  { collection: 'kids', basePath: '/kids' },
  { collection: 'other', basePath: '/other' },
]

/** Every listing of every section, tagged with the section it lives in. */
export const allProducts = (data) =>
  PRODUCT_SECTIONS.flatMap(({ collection, basePath }) =>
    rows(data, collection).map((item) => ({ ...item, collection, basePath }))
  )

const isNewOrder = (order) => ['new', 'awaiting_payment'].includes(String(order?.status || 'new'))
const isCancelled = (order) => String(order?.status || '') === 'cancelled'

/** The four headline numbers. Each one links to the list it came from. */
export function buildStats(data) {
  const orders = rows(data, 'carts')
  const products = allProducts(data)
  const users = rows(data, 'users')

  const newOrders = orders.filter(isNewOrder).length
  const revenue = orders.filter((o) => !isCancelled(o)).reduce((sum, o) => sum + (Number(o.total) || 0), 0)
  const outOfStock = products.filter((p) => p.inStock === false).length
  const blocked = users.filter((u) => u.blocked).length

  return [
    {
      id: 'orders',
      label: 'Замовлення',
      value: String(orders.length),
      hint: newOrders
        ? `${newOrders} ${plural(newOrders, 'нове замовлення', 'нових замовлення', 'нових замовлень')} ${plural(newOrders, 'чекає', 'чекають', 'чекають')} обробки`
        : 'Усі оброблені',
      to: '/admin/carts',
      icon: 'orders',
      attention: newOrders > 0,
    },
    {
      id: 'revenue',
      label: 'Сума замовлень',
      value: money(revenue),
      hint: 'Без скасованих замовлень',
      to: '/admin/carts',
      icon: 'orders',
      attention: false,
    },
    {
      id: 'products',
      label: 'Позиції каталогу',
      value: String(products.length),
      hint: outOfStock
        ? `${outOfStock} ${plural(outOfStock, 'позиція', 'позиції', 'позицій')} не в наявності`
        : 'Усі в наявності',
      to: '/admin/boxes',
      icon: 'box',
      attention: outOfStock > 0,
    },
    {
      id: 'users',
      label: 'Покупці',
      value: String(users.length),
      hint: blocked ? `${blocked} ${plural(blocked, 'заблокований', 'заблоковані', 'заблоковано')}` : 'Усі активні',
      to: '/admin/users',
      icon: 'users',
      attention: blocked > 0,
    },
  ]
}

/**
 * "Потребує уваги" — the short list of things that are wrong RIGHT NOW: orders
 * nobody has opened, positions that sold out, drafts that never went live.
 * An empty list is a good sign, and the card says so instead of showing nothing.
 */
export function buildAttention(data) {
  const items = []
  const orders = rows(data, 'carts')
  const products = allProducts(data)
  const users = rows(data, 'users')
  const articles = [...rows(data, 'boxArticles'), ...rows(data, 'palletArticles')]
  const faq = rows(data, 'faq')
  const banners = rows(data, 'banners')

  const newOrders = orders.filter(isNewOrder).length
  if (newOrders) {
    items.push({
      id: 'new-orders',
      text: `${newOrders} ${plural(newOrders, 'нове замовлення', 'нових замовлення', 'нових замовлень')} ${plural(newOrders, 'чекає', 'чекають', 'чекають')} обробки`,
      to: '/admin/carts',
      tone: 'new',
    })
  }

  const awaitingPayment = orders.filter((o) => String(o.status || '') === 'awaiting_payment').length
  if (awaitingPayment) {
    items.push({
      id: 'awaiting-payment',
      text: `${awaitingPayment} ${plural(awaitingPayment, 'замовлення очікує', 'замовлення очікують', 'замовлень очікують')} підтвердження оплати`,
      to: '/admin/carts',
      tone: 'new',
    })
  }

  // Top-ups: the money is already on the owner's card, so an unconfirmed
  // transfer is the most time-sensitive thing in the panel.
  const waitingTopups = rows(data, 'topupRequests').filter((row) =>
    ['pending', 'claimed'].includes(String(row.status || ''))
  )
  if (waitingTopups.length) {
    const sum = waitingTopups.reduce((total, row) => total + (Number(row.amount) || 0), 0)
    items.push({
      id: 'pending-topups',
      text: `${waitingTopups.length} ${plural(waitingTopups.length, 'переказ', 'перекази', 'переказів')} на ${money(sum)} ${plural(waitingTopups.length, 'чекає', 'чекають', 'чекають')} підтвердження`,
      to: '/admin/payments/topup',
      tone: 'new',
    })
  }

  // Card payments for orders and promotions: the same kind of decision, and the
  // buyer is waiting for it before their purchase moves on.
  const waitingCardPayments = rows(data, 'paymentRequests').filter((row) =>
    ['pending', 'claimed'].includes(String(row.status || ''))
  )
  if (waitingCardPayments.length) {
    const sum = waitingCardPayments.reduce((total, row) => total + (Number(row.amount) || 0), 0)
    items.push({
      id: 'pending-card-payments',
      text: `${waitingCardPayments.length} ${plural(waitingCardPayments.length, 'оплата карткою', 'оплати карткою', 'оплат карткою')} на ${money(sum)} ${plural(waitingCardPayments.length, 'чекає', 'чекають', 'чекають')} підтвердження`,
      to: '/admin/payments/card',
      tone: 'new',
    })
  }

  const outOfStock = products.filter((p) => p.inStock === false).length

  // Marketplace moderation: a shop nobody approved cannot sell, and a listing
  // nobody approved is invisible — both are decisions only the owner can make.
  const waitingSellers = pendingSellers(data).length
  if (waitingSellers) {
    items.push({
      id: 'pending-sellers',
      text: `${waitingSellers} ${plural(waitingSellers, 'магазин чекає', 'магазини чекають', 'магазинів чекають')} перевірки`,
      to: '/admin/moderation/sellers',
      tone: 'new',
    })
  }

  const waitingProducts = pendingProducts(data).length
  if (waitingProducts) {
    items.push({
      id: 'pending-products',
      text: `${waitingProducts} ${plural(waitingProducts, 'товар продавця чекає', 'товари продавців чекають', 'товарів продавців чекають')} перевірки`,
      to: '/admin/moderation/products',
      tone: 'new',
    })
  }

  // The automatic check's own queue: a listing it flagged is invisible to
  // buyers until the owner decides, so it is the most urgent kind of task.
  const waitingReview = pendingReviewProducts(data).length
  if (waitingReview) {
    items.push({
      id: 'pending-review',
      text: `${waitingReview} ${plural(waitingReview, 'об’явлення не пройшло', 'об’явлення не пройшли', 'об’явлень не пройшли')} автоперевірку`,
      to: '/admin/moderation/queue',
      tone: 'new',
    })
  }

  const blockedMessages = rows(data, 'messages').filter((message) => message.blocked).length
  if (blockedMessages) {
    items.push({
      id: 'blocked-messages',
      text: `${blockedMessages} ${plural(blockedMessages, 'повідомлення в чатах', 'повідомлення в чатах', 'повідомлень у чатах')} з прибраними контактами`,
      to: '/admin/chats',
      tone: 'neutral',
    })
  }

  if (outOfStock) {
    items.push({
      id: 'out-of-stock',
      text: `${outOfStock} ${plural(outOfStock, 'позиція', 'позиції', 'позицій')} без наявності`,
      to: '/admin/boxes',
      tone: 'new',
    })
  }

  if (!products.length) {
    items.push({
      id: 'empty-catalog',
      text: 'У каталозі немає жодної позиції — покупцям нема чого замовити',
      to: '/admin/boxes/new',
      tone: 'danger',
    })
  }

  const drafts = articles.filter((a) => a.published === false).length
  if (drafts) {
    items.push({
      id: 'draft-articles',
      text: `${drafts} ${plural(drafts, 'стаття', 'статті', 'статей')} у чернетках`,
      to: '/admin/boxArticles',
      tone: 'neutral',
    })
  }

  const hiddenFaq = faq.filter((q) => q.published === false).length
  if (hiddenFaq) {
    items.push({
      id: 'hidden-faq',
      text: `${hiddenFaq} ${plural(hiddenFaq, 'питання', 'питання', 'питань')} приховано з сайту`,
      to: '/admin/faq',
      tone: 'neutral',
    })
  }

  // Banner campaigns users sent from their account. They used to sit in a
  // generic list nobody opened; now they are the «Заявки користувачів» view of
  // the banner section, and a request nobody answered is work waiting there.
  const waitingBannerRequests = rows(data, 'bannerRequests').filter(
    (row) => String(row.status || 'pending') === 'pending',
  )
  if (waitingBannerRequests.length) {
    items.push({
      id: 'banner-requests',
      text: `${waitingBannerRequests.length} ${plural(waitingBannerRequests.length, 'заявка на банер', 'заявки на банер', 'заявок на банер')} ${plural(waitingBannerRequests.length, 'чекає', 'чекають', 'чекають')} рішення`,
      to: bannerAdsPath('banners', 'requests'),
      tone: 'new',
    })
  }

  const offBanners = banners.filter((b) => b.enabled === false).length
  if (offBanners) {
    items.push({
      id: 'off-banners',
      text: `${offBanners} ${plural(offBanners, 'банер вимкнено', 'банери вимкнено', 'банерів вимкнено')}`,
      to: bannerAdsPath('banners', 'rails'),
      tone: 'neutral',
    })
  }

  const blocked = users.filter((u) => u.blocked).length
  if (blocked) {
    items.push({
      id: 'blocked-users',
      text: `${blocked} ${plural(blocked, 'покупець заблокований', 'покупці заблоковані', 'покупців заблоковано')}`,
      to: '/admin/users',
      tone: 'danger',
    })
  }

  return items
}

/** The last few orders, newest first — the panel's most-used table. */
export function recentOrders(data, limit = 5) {
  return rows(data, 'carts')
    .slice()
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, limit)
}

/**
 * Shortcuts to the actions an owner actually performs. Only the ones whose
 * resource exists are returned, so the grid never links to a missing screen.
 */
export function quickLinks(resources) {
  const all = [
    { resource: 'boxes', to: '/admin/moderation/queue', label: 'Черга перевірки', hint: 'Об’явлення після автоперевірки', icon: 'shield' },
    { resource: 'sellers', to: '/admin/moderation/sellers', label: 'Перевірити продавців', hint: 'Заявки магазинів', icon: 'shield' },
    { resource: 'boxes', to: '/admin/moderation/products', label: 'Перевірити товари', hint: 'Позиції продавців', icon: 'box' },
    { resource: 'conversations', to: '/admin/chats', label: 'Чати покупців', hint: 'Листування з продавцями', icon: 'chat' },
    { resource: 'blocks', to: '/admin/blocks', label: 'Блок-лист', hint: 'Заблокувати за поштою, телефоном, пристроєм', icon: 'lock' },
    { resource: 'boxes', to: '/admin/promotions/settings', label: 'Реклама', hint: 'Ціни VIP і ТОП, терміни, бонус поповнення', icon: 'promote' },
    { resource: 'boxes', to: '/admin/payments/topup', label: 'Заявки на поповнення', hint: 'Підтвердити перекази на баланс', icon: 'card' },
    { resource: 'boxes', to: '/admin/payments/card', label: 'Оплати карткою', hint: 'Замовлення й реклама за переказом', icon: 'card' },
    { resource: 'boxes', to: '/admin/boxes/new', label: 'Додати бокс', hint: 'Нова позиція в каталозі', icon: 'box' },
    { resource: 'pallets', to: '/admin/pallets/new', label: 'Додати палету', hint: 'Оптова партія', icon: 'pallet' },
    { resource: 'boxArticles', to: '/admin/boxArticles/new', label: 'Написати статтю', hint: 'Розділ «Статті»', icon: 'article' },
    { resource: 'faq', to: '/admin/faq/new', label: 'Додати питання', hint: 'Часті питання', icon: 'faq' },
    { resource: 'siteTexts', to: '/admin/siteTexts', label: 'Тексти сайту', hint: 'Будь-який напис', icon: 'texts' },
    // One door for every banner: the bands of the front page, the strip on a
    // listing page, the rails, the places, the prices and the numbers.
    { resource: 'banners', to: bannerAdsPath('banners'), label: 'Банерна реклама', hint: 'Банери, місця, ціни, статистика', icon: 'banners' },
  ]
  return all.filter((link) => resources?.[link.resource])
}

// ---------------------------------------------------------------------------
// The wallet — the money on the site and the campaign behind it
// ---------------------------------------------------------------------------

/**
 * What the money side looks like right now: how much sits on the buyers'
 * balances, what the top-up campaigns have paid out, and which campaign is
 * running. Read-only — the switches live in «Акції для поповнення», and this
 * card only says what is true at this moment.
 */
export function walletSummary(data) {
  const wallets = rows(data, 'wallets')
  const movements = rows(data, 'walletTransactions')
  // The bonus is ONE number in `promotionSettings` — the same row the top-up
  // form shows and the server credits. Reading a list of campaigns here would
  // let the dashboard announce a bonus the site does not pay.
  const settings = normalizePromotionSettings(rows(data, 'promotionSettings')[0] || {})

  const ofType = (type) => movements.filter((row) => String(row.type || '') === type)
  const sum = (list, pick) => list.reduce((total, row) => total + (Number(pick(row)) || 0), 0)

  const percent = Number(settings.topupBonusPercent) || 0
  const live =
    settings.topupBonusEnabled && percent > 0
      ? { title: `+${percent} % до поповнення балансу`, percent }
      : null
  const bonusRows = ofType('bonus')

  return {
    wallets: wallets.length,
    balance: sum(wallets, (wallet) => wallet.balance),
    topups: sum(ofType('topup'), (row) => row.amount),
    bonus: sum(bonusRows, (row) => row.amount),
    bonusCount: bonusRows.length,
    spent: sum(ofType('expense'), (row) => row.amount),
    live,
    liveTerms: live
      ? `поповнення на 100 ₴ дає ${100 + Math.floor((100 * percent) / 100)} ₴ на балансі`
      : '',
    switchedOn: live ? 1 : 0,
    promotions: 1,
  }
}

// ---------------------------------------------------------------------------
// Marketplace moderation — the queues behind /admin/moderation/*
// ---------------------------------------------------------------------------

/** Every product a seller published, flattened from every catalog section. */
export function sellerProducts(data) {
  return allProducts(data).filter((item) => item.sellerId)
}

/** A seller product's moderation state. A listing without one is waiting. */
export function productStatus(product) {
  return String(product?.moderationStatus || 'pending')
}

/** Shops that registered but have not been approved yet. */
export function pendingSellers(data) {
  return rows(data, 'sellers').filter((seller) => String(seller.status || 'pending') === 'pending')
}

/** Seller listings waiting for a decision. */
export function pendingProducts(data) {
  return sellerProducts(data).filter((product) => productStatus(product) === 'pending')
}

/**
 * Listings the automatic check flagged and nobody has decided on yet — the
 * queue behind «Черга перевірки». A listing the owner already approved or
 * rejected is not a task, whatever the check once thought of it.
 */
export function pendingReviewProducts(data) {
  return allProducts(data).filter((product) => productStatus(product) === 'pending_review')
}

/** Blocks that are in force right now — the badge of «Блок-лист». */
export function activeBlockCount(data) {
  return rows(data, 'blocks').filter((block) => block.active !== false).length
}

/**
 * «Приховати всі об’явлення користувачів» — the ONE switch of the catalog.
 *
 * The server derives these numbers from the rows themselves (see
 * visibilityStateOf in server.js); this function only turns them into the words
 * the screen uses. The button, the confirmation dialog and the result line all
 * read it, so the number the owner confirms is exactly the number the sweep will
 * touch — and the owner's own listings are counted separately, because the
 * switch never reaches them.
 */
export function listingVisibilitySummary(state) {
  const total = Math.max(0, Number(state?.totalListings) || 0)
  const own = Math.max(0, Number(state?.adminOwnedCount) || 0)
  const users = Math.max(0, Number(state?.userOwnedCount) || 0)
  const hidden = Math.min(users, Math.max(0, Number(state?.hiddenCount) || 0))
  const visibleUsers = Math.max(0, users - hidden)
  const sweepActive = hidden > 0

  const places = (n) => plural(n, 'позиція', 'позиції', 'позицій')
  const listings = (n) => plural(n, 'об’явлення', 'об’явлення', 'об’явлень')

  return {
    total,
    own,
    users,
    hidden,
    visibleUsers,
    sweepActive,
    lastSweepAt: String(state?.lastSweepAt || ''),
    // What the button does on the next press, and how many listings it touches.
    nextAction: sweepActive ? 'restore' : 'hide',
    affected: sweepActive ? hidden : visibleUsers,
    actionLabel: sweepActive ? 'Повернути об’явлення користувачів' : 'Приховати всі об’явлення користувачів',
    statusLabel: sweepActive ? 'Об’явлення користувачів приховані' : 'Об’явлення користувачів на сайті',
    statusHint: sweepActive
      ? `Покупець бачить лише ваші ${own} ${places(own)}. ${hidden} ${listings(hidden)} користувачів знято з сайту — їх можна повернути однією кнопкою.`
      : `Зараз на сайті ${visibleUsers} ${listings(visibleUsers)} користувачів поруч із вашими ${own} ${places(own)}. Одна кнопка зніме їх усі одразу.`,
  }
}

/** The numbers the sidebar badges and the dashboard show. */
export function moderationCounts(data) {
  const conversations = rows(data, 'conversations')
  return {
    pendingSellers: pendingSellers(data).length,
    pendingProducts: pendingProducts(data).length,
    pendingReview: pendingReviewProducts(data).length,
    activeBlocks: activeBlockCount(data),
    // Top-up transfers the owner has to confirm — money waiting for a decision.
    pendingTopups: rows(data, 'topupRequests').filter((row) =>
      ['pending', 'claimed'].includes(String(row.status || ''))
    ).length,
    // Card payments for orders and promotions waiting for the same decision.
    pendingCardPayments: rows(data, 'paymentRequests').filter((row) =>
      ['pending', 'claimed'].includes(String(row.status || ''))
    ).length,
    // Banner campaigns users sent from their account — the counter of the
    // «Банерна реклама» block, so a request never waits unseen.
    pendingBannerRequests: rows(data, 'bannerRequests').filter(
      (row) => String(row.status || 'pending') === 'pending',
    ).length,
    unreadChats: conversations.filter(
      (conversation) =>
        (Number(conversation.sellerUnread) || 0) + (Number(conversation.buyerUnread) || 0) > 0,
    ).length,
    blockedMessages: rows(data, 'messages').filter((message) => message.blocked).length,
    // Listings the owner's ONE switch has taken off the site («Видимість
    // об’явлень»). The badge keeps the number in the sidebar, so a storefront
    // left empty by accident is noticed long before a buyer does.
    hiddenListings: allProducts(data).filter((product) => product.adminHidden === true).length,
  }
}

// ---------------------------------------------------------------------------
// One order, one buyer — the rules behind the detail screens
// ---------------------------------------------------------------------------

/** Short human number for an order: the tail of its id, e.g. "3B285E". */
export function shortId(id) {
  const text = String(id || '')
  return text.length > 8 ? text.slice(-6).toUpperCase() : text
}

/** The statuses a resource declares, with the tone each one is drawn in. */
export function statusOptions(spec) {
  const field = statusField(spec)
  const options = field?.options || []
  return options.map((option) => {
    const value = String(option.value ?? option.id)
    return {
      value,
      label: String(option.label ?? option.value ?? value),
      tone: option.tone || STATUS_TONES[value.toLowerCase()] || 'neutral',
    }
  })
}

/** The forward path of an order — everything except the "stopped" statuses,
 *  which the detail screen offers as a separate action. */
export function orderSteps(spec) {
  return statusOptions(spec).filter((status) => status.tone !== 'danger')
}

/** The statuses that end an order early (cancelled, rejected…). */
export function stopStatuses(spec) {
  return statusOptions(spec).filter((status) => status.tone === 'danger')
}

/** Order lines, whatever shape the cart happened to store them in. */
export function orderItems(order) {
  const items = Array.isArray(order?.items) ? order.items : []
  return items.map((item, index) => {
    const price = Number(item.price) || 0
    const qty = Number(item.qty ?? item.quantity ?? 1) || 1
    return {
      key: String(item.productId ?? item.id ?? index),
      title: item.title || item.name || 'Позиція',
      image: item.image || item.imageUrl || '',
      price,
      qty,
      sum: price * qty,
      kind: item.kind || '',
      slug: item.slug || '',
    }
  })
}

/** Lines, units, subtotal and total of one order. `delivery` is whatever the
 *  total carries on top of the lines — usually 0, but never hidden. */
export function orderTotals(order) {
  const items = orderItems(order)
  const subtotal = items.reduce((sum, item) => sum + item.sum, 0)
  const total = Number(order?.total) || subtotal
  return {
    lines: items.length,
    units: items.reduce((sum, item) => sum + item.qty, 0),
    subtotal,
    total,
    delivery: Math.max(0, total - subtotal),
  }
}

/** Orders that belong to one account: by id first, then by e-mail. */
export function ordersOfUser(orders, user) {
  if (!user) return []
  const email = String(user.email || '').toLowerCase()
  return (orders || [])
    .filter(
      (order) =>
        (user.id && order.userId === user.id) ||
        (email && String(order.userEmail || '').toLowerCase() === email),
    )
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
}

/** How much one buyer has ordered and spent — the numbers on the user screen. */
export function userStats(orders) {
  const list = orders || []
  const spent = list
    .filter((order) => String(order.status || '') !== 'cancelled')
    .reduce((sum, order) => sum + (Number(order.total) || 0), 0)
  return { count: list.length, spent, last: list[0]?.createdAt || null }
}

/** Where a record lives on the public site — the "open on site" link of a form.
 *  Returns null when the record has no page of its own (orders, buyers). */
export function publicUrl(resource, record) {
  if (!record) return null
  const slug = record.slug
  switch (resource) {
    case 'boxes':
      return slug ? `/box/${slug}` : '/catalog?category=boxes'
    case 'pallets':
      return slug ? `/pallet/${slug}` : '/catalog?category=pallets'
    case 'electronics':
    case 'clothing':
    case 'shoes':
    case 'furniture':
    case 'cars':
    case 'realestate':
    case 'services':
    case 'kids':
    case 'other':
      return slug ? `/${resource}/${slug}` : `/catalog?category=${resource}`
    case 'categories':
      return slug ? `/catalog?category=${slug}` : '/catalog'
    case 'boxArticles':
    case 'palletArticles':
    case 'articles':
      return record.id ? `/articles/${record.id}` : '/articles'
    case 'faq':
      return '/faq'
    case 'pages':
      return slug ? `/info/${slug}` : null
    case 'banners':
    case 'siteTexts':
      return '/'
    case 'checkoutSettings':
    case 'deliveryMethods':
    case 'paymentMethods':
      return '/checkout'
    default:
      return null
  }
}

/** How many delivery / payment methods the buyer can actually pick — the line
 *  under the heading of the checkout screen. Disabled rows are not counted:
 *  they exist in the panel but never reach the site. */
export function checkoutCounts(delivery, payment) {
  const live = (rows) => (Array.isArray(rows) ? rows : []).filter((row) => row && row.enabled !== false).length
  return { delivery: live(delivery), payment: live(payment) }
}

/**
 * The owner's four access switches, in one sentence each — what the site looks
 * like RIGHT NOW, not what the form is about to save. Used by the «Доступ і
 * реєстрація» screen so the summary always matches the saved state.
 *
 * The switches are not independent: shops and the chat live INSIDE accounts, so
 * closing both doors of an account closes them too. The derived flags below
 * mirror src/store/authSettings.jsx exactly, which is what the storefront reads.
 */
export function authAccessSummary({
  loginEnabled,
  registrationEnabled,
  sellerRegisterEnabled,
  chatEnabled,
} = {}) {
  const login = loginEnabled !== false
  const registration = registrationEnabled !== false
  const accounts = login || registration
  const sellers = accounts && sellerRegisterEnabled !== false
  const chat = accounts && chatEnabled !== false

  const doors = [
    {
      id: 'login',
      label: 'Вхід в акаунт',
      enabled: login,
      state: login ? 'Відкрито' : 'Закрито',
      hint: login
        ? 'Кнопка «Увійти» є в шапці, сторінка входу працює.'
        : 'Кнопки «Увійти» немає, сторінка входу показує, що вхід вимкнено.',
    },
    {
      id: 'registration',
      label: 'Реєстрація покупця',
      enabled: registration,
      state: registration ? 'Відкрито' : 'Закрито',
      hint: registration
        ? 'Нові покупці можуть створити акаунт самостійно.'
        : 'Створити новий акаунт неможливо — ні з сайту, ні запитом до сервера.',
    },
    {
      id: 'sellers',
      label: 'Продавці та магазини',
      enabled: sellers,
      state: sellers ? 'Показано' : 'Прибрано',
      hint: sellers
        ? 'Розділ «Продавці», рейтинги, відгуки та кабінет продавця на сайті.'
        : accounts
          ? 'Розділ «Продавці», рейтинги, відгуки й кабінет продавця прибрані з сайту.'
          : 'Прибрані разом з акаунтами — без входу магазини не працюють.',
    },
    {
      id: 'chat',
      label: 'Чат покупця з продавцем',
      enabled: chat,
      state: chat ? 'Показано' : 'Прибрано',
      hint: chat
        ? 'Кнопка «Написати продавцю» та сторінка повідомлень працюють.'
        : accounts
          ? 'Кнопки «Написати продавцю» немає, сторінка повідомлень показує пояснення.'
          : 'Прибраний разом з акаунтами — писати можна лише з акаунта.',
    },
  ]

  // What a visitor actually sees on the storefront, element by element. The
  // catalogue, the cart and checkout are never touched by these switches.
  const storefront = [
    { id: 'login', label: 'Кнопка «Увійти» в шапці', visible: login },
    { id: 'register', label: 'Реєстрація покупця', visible: registration },
    { id: 'account', label: 'Особистий кабінет покупця', visible: accounts },
    { id: 'sellers', label: 'Розділ «Продавці» та лента топ-продавців', visible: sellers },
    { id: 'reviews', label: 'Рейтинги й відгуки про продавців', visible: sellers },
    { id: 'sellerCabinet', label: 'Кабінет продавця та додавання товарів', visible: sellers },
    { id: 'chat', label: 'Кнопка «Написати продавцю» і чат', visible: chat },
    { id: 'catalog', label: 'Каталог, кошик і оформлення замовлення', visible: true },
  ]

  const closed = doors.filter((door) => !door.enabled).length
  const label =
    closed === 0
      ? 'Усе ввімкнено'
      : !accounts
        ? 'Акаунти вимкнено — сайт працює як каталог'
        : closed === 1
          ? 'Один розділ прибрано'
          : `Прибрано розділів: ${closed}`

  return {
    doors,
    storefront,
    closed,
    accounts,
    sellers,
    chat,
    label,
    tone: closed === 0 ? 'done' : !accounts ? 'danger' : 'new',
  }
}

// ---------------------------------------------------------------------------
// The home page's control screens — one sentence each
// ---------------------------------------------------------------------------

/**
 * What the header of «Блоки головної» and «Рекламні банери» says: how much of
 * the page is switched on, how many paid bands are running, and whether anything
 * is waiting for its date. The numbers come from the same rows the site reads
 * (`/api/home/admin/config`), so a block the owner hid five minutes ago is
 * counted here as hidden — the panel can never claim a section is on the page
 * while a visitor would not see it.
 *
 * Nobody is asked to read two lists to answer «що зараз на головній?»: the
 * sentence names the hidden blocks by their own headings, and the paid bands are
 * split into what is live right now, what is scheduled and what has finished.
 */
export function homeControlSummary({ blocks = [], banners = [] } = {}, now = Date.now()) {
  const list = (Array.isArray(blocks) ? blocks : []).filter(Boolean)
  const hidden = list.filter((block) => block.visible === false)
  const paidBlocks = list.filter((block) =>
    String(block?.settings?.slotKey || block?.slotKey || '')
  )

  const states = (Array.isArray(banners) ? banners : [])
    .filter(Boolean)
    .map((banner) => String(banner.state || adBannerStatus(banner, now) || ''))

  const count = (state) => states.filter((value) => value === state).length
  const shown = Math.max(0, list.length - hidden.length)

  return {
    blocksTotal: list.length,
    blocksShown: shown,
    blocksHidden: hidden.length,
    hiddenLabels: hidden.map((block) => String(block.label || block.key || '')),
    adBlocks: paidBlocks.length,
    bannersTotal: states.length,
    live: count('active'),
    scheduled: count('scheduled'),
    expired: count('expired'),
    disabled: count('disabled'),
    label: list.length
      ? `На головній ${shown} ${plural(shown, 'блок', 'блоки', 'блоків')} з ${list.length}`
      : 'Блоки головної ще не завантажені',
    hint: hidden.length
      ? `Приховано: ${hidden.map((block) => block.label || block.key).join(' · ')}`
      : 'Усі блоки показуються покупцям',
    tone: hidden.length ? 'new' : 'done',
    bannersHint: states.length
      ? `Показуються зараз: ${count('active')} · за розкладом: ${count('scheduled')} · завершені: ${count('expired')}`
      : 'Платних банерів немає — рекламні смуги на головній порожні',
  }
}

// ---------------------------------------------------------------------------
// «Статистика реклами» — the words the screen puts around the numbers
// ---------------------------------------------------------------------------

/**
 * «31.10.2026 – 29.11.2026» — the Kyiv days the figures were counted over.
 *
 * The payload already carries the resolved range (server-ads-stats.js), so this
 * only picks the right way to SAY it: one day is one date, «за весь час» has no
 * dates at all, and a half-typed custom range is honest about its one end.
 */
export function adStatsRangeLabel(period = {}) {
  if (!period || period.preset === 'all') return 'За весь час'
  const from = String(period.fromLabel || '')
  const to = String(period.toLabel || '')
  if (from && to) return from === to ? from : `${from} – ${to}`
  if (from) return `з ${from}`
  if (to) return `до ${to}`
  return 'За весь час'
}

/**
 * The sentence under the head of the statistics screen, plus what to say when
 * the period is empty. Three cases, and all three tell the truth:
 *
 *   · no advertising order has ever been placed  → say that, not «0 ₴» under a
 *     row of tiles that would look like a shop which sold nothing this month;
 *   · orders exist, none inside the period       → say so AND name the all-time
 *     total, so «порожньо» never reads as «зламанося»;
 *   · figures inside the period                  → one line with money, paid
 *     orders and live placements.
 *
 * `live` is deliberately period-independent: a placement bought last month and
 * running today is a thing the owner must see whatever the filter says.
 */
export function adStatsHeadline(payload) {
  const empty = {
    range: 'За весь час',
    text: 'Рекламних замовлень ще немає — цифри з’являться після першого замовлення.',
    tone: 'plain',
    liveText: '',
  }
  if (!payload || typeof payload !== 'object') return empty

  const summary = payload.summary || {}
  const live = payload.live || {}
  const range = adStatsRangeLabel(payload.period)

  const paid = Number(summary.paidOrders) || 0
  const orders = Number(summary.orders) || 0
  const revenue = summary.revenueLabel || money(summary.revenue)
  const active = Number(summary.activePlacements) || 0
  const finished = Number(summary.finishedPlacements) || 0

  const liveText =
    Number(live.activePlacements) || Number(live.scheduledPlacements) || Number(live.pausedPlacements)
      ? `Зараз на сайті: ${Number(live.activePlacements) || 0} показується · ${Number(live.scheduledPlacements) || 0} заплановано · ${Number(live.pausedPlacements) || 0} на паузі`
      : ''

  if (!payload.hasOrders) return empty

  if (payload.empty || orders === 0) {
    const allPaid = Number(live.paidOrders) || 0
    return {
      range,
      text: `За цей період рекламних замовлень немає. За весь час: ${live.revenueLabel || money(live.revenue)} і ${allPaid} ${plural(allPaid, 'оплачене замовлення', 'оплачені замовлення', 'оплачених замовлень')}.`,
      tone: 'plain',
      liveText,
    }
  }

  return {
    range,
    text: `${range}: ${revenue} · ${paid} ${plural(paid, 'оплачене замовлення', 'оплачені замовлення', 'оплачених замовлень')} · показується ${active} · завершено ${finished}.`,
    tone: paid > 0 ? 'done' : 'plain',
    liveText,
  }
}
