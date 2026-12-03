// Locations API — fetches the region/city hierarchy for seller product forms.
// Locations are public (any visitor can read them), so no auth token needed.

import { list } from './api.js'

/**
 * Fetch all locations from the API and group them by region.
 * Returns an array of { region, cities: [{ id, city, order }] } sorted by region name.
 */
export async function getLocationsByRegion() {
  const all = await list('locations')
  const map = {}
  for (const loc of all) {
    if (!map[loc.region]) map[loc.region] = []
    map[loc.region].push({ id: loc.id, city: loc.city, order: loc.order ?? 0 })
  }
  // Sort regions alphabetically
  const regions = Object.keys(map).sort()
  // Sort cities within each region by order, then alphabetically
  for (const region of regions) {
    map[region].sort((a, b) => a.order - b.order || a.city.localeCompare(b.city))
  }
  return regions.map((region) => ({ region, cities: map[region] }))
}

/**
 * Get a flat list of all unique region names, sorted.
 */
export async function getRegions() {
  const all = await list('locations')
  const set = new Set(all.map((loc) => loc.region))
  return [...set].sort()
}

/**
 * Get cities for a specific region, sorted by order then name.
 */
export async function getCitiesByRegion(region) {
  const all = await list('locations')
  return all
    .filter((loc) => loc.region === region)
    .map((loc) => ({ id: loc.id, city: loc.city, order: loc.order ?? 0 }))
    .sort((a, b) => a.order - b.order || a.city.localeCompare(b.city))
}