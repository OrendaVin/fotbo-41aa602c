import {
  bannerArchivePatch,
  bannerRestorePatch,
  bannerStatus,
  isBannerLive,
} from '../src/lib/bannerSchedule.js'

const now = Date.now()
const row = {
  id: 'x',
  title: 't',
  status: 'published',
  enabled: true,
  imageUrl: '/a.png',
  pageId: 'catalog',
  pageType: 'catalog',
  pagePath: '/catalog',
  slotKey: 'catalog',
  startsAt: new Date(now - 3600000).toISOString(),
  endsAt: new Date(now + 5 * 86400000).toISOString(),
}

const archived = { ...row, ...bannerArchivePatch(row, { now }).patch }
console.log('archived:', bannerStatus(archived, now), 'live?', isBannerLive(archived, now), 'enabled', archived.enabled)

const restored = { ...archived, ...bannerRestorePatch(archived, { now }).patch }
console.log(
  'restored:',
  bannerStatus(restored, now),
  'live?',
  isBannerLive(restored, now),
  'enabled',
  restored.enabled,
  'archivedAt',
  JSON.stringify(restored.archivedAt)
)
