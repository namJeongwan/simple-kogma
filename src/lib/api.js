import { clearCredentials, getAuthHeader, setCredentials } from './auth.js'

const BASE = '/api/v1'
const MEDIA_BASE = '/komga/api/v1'
const LAST_SYNC_KEY = 'simplekomga.sync.lastscan'
const LOCALE_KEY = 'simplekomga.locale'

function authHeaders(extra = {}) {
  const h = { ...extra }
  const a = getAuthHeader()
  if (a) h.Authorization = a
  return h
}

export async function login(user, pass) {
  setCredentials(user, pass)
  // Komga moved the current-user endpoint to /api/v2 (v1 returns 404)
  const res = await fetch('/api/v2/users/me', { headers: authHeaders() })
  if (res.status === 200) return true
  clearCredentials()
  return false
}

export async function logout() {
  try {
    await fetch('/api/logout', { method: 'POST', headers: authHeaders() })
  } finally {
    clearCredentials()
  }
}

export async function getMe() {
  const res = await fetch('/api/v2/users/me', { headers: authHeaders() })
  if (!res.ok) throw new Error('me ' + res.status)
  return res.json()
}

export async function getLastSync() {
  const res = await fetch(`${BASE}/client-settings/global/list`, { headers: authHeaders() })
  if (!res.ok) throw new Error('sync status ' + res.status)
  const settings = await res.json()
  return settings[LAST_SYNC_KEY]?.value ?? null
}

export async function getLocalePreference() {
  const res = await fetch(`${BASE}/client-settings/user/list`, { headers: authHeaders() })
  if (!res.ok) throw new Error('locale setting ' + res.status)
  const settings = await res.json()
  return settings[LOCALE_KEY]?.value ?? null
}

export async function saveLocalePreference(value) {
  const res = await fetch(`${BASE}/client-settings/user`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ [LOCALE_KEY]: { value } }),
  })
  if (!res.ok) throw new Error('locale setting save ' + res.status)
}

export async function syncLibraries() {
  const librariesRes = await fetch(`${BASE}/libraries`, { headers: authHeaders() })
  if (!librariesRes.ok) throw new Error('libraries ' + librariesRes.status)
  const libraries = await librariesRes.json()

  await Promise.all(libraries.map(async ({ id }) => {
    const res = await fetch(`${BASE}/libraries/${id}/scan`, {
      method: 'POST',
      headers: authHeaders(),
    })
    if (res.status !== 202) throw new Error('scan ' + res.status)
  }))

  const timestamp = new Date().toISOString()
  const settingRes = await fetch(`${BASE}/client-settings/global`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      [LAST_SYNC_KEY]: { value: timestamp, allowUnauthorized: false },
    }),
  })
  if (!settingRes.ok) throw new Error('sync status save ' + settingRes.status)
  return timestamp
}

function isCondition(field, value) {
  return { [field]: { operator: 'is', value } }
}

function anyOf(field, values = []) {
  const selected = values.filter(Boolean)
  return selected.length ? { anyOf: selected.map((value) => isCondition(field, value)) } : null
}

export function buildSeriesSearch(search = '', filters = {}) {
  const conditions = [
    anyOf('libraryId', filters.libraryIds),
    anyOf('genre', filters.genres),
    anyOf('tag', filters.tags),
    anyOf('seriesStatus', filters.statuses),
    anyOf('readStatus', filters.readStatuses),
  ].filter(Boolean)
  const term = search.trim()

  return {
    ...(conditions.length ? { condition: { allOf: conditions } } : {}),
    ...(term ? { fullTextSearch: term } : {}),
  }
}

export async function getSeries(search = '', filters = {}) {
  const res = await fetch(`${BASE}/series/list?size=500`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(buildSeriesSearch(search, filters)),
  })
  if (!res.ok) throw new Error('series ' + res.status)
  const data = await res.json()
  return data.content.map(mapSeries)
}

function mapSeries(s) {
  return {
    id: s.id,
    name: s.metadata?.title?.trim() || s.name,
    booksCount: s.booksCount ?? 0,
    booksReadCount: s.booksReadCount ?? 0,
    booksUnreadCount: s.booksUnreadCount ?? 0,
    booksInProgressCount: s.booksInProgressCount ?? 0,
  }
}

function mapBook(b) {
  return {
    id: b.id,
    name: b.metadata?.title?.trim() || b.name,
    seriesId: b.seriesId,
    seriesTitle: b.seriesTitle ?? '',
    pagesCount: b.media?.pagesCount ?? 0,
    readProgress: b.readProgress ?? null,
  }
}

async function getPage(url, label, options = {}) {
  const res = await fetch(url, { ...options, headers: authHeaders(options.headers) })
  if (!res.ok) throw new Error(`${label} ${res.status}`)
  return res.json()
}

export async function getKeepReading(limit = 12) {
  const data = await getPage(`${BASE}/books/list?size=${limit}&sort=readProgress.readDate,desc`, 'keep reading', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      condition: { allOf: [{ readStatus: { operator: 'is', value: 'IN_PROGRESS' } }] },
    }),
  })
  return data.content.map(mapBook)
}

export async function getOnDeck(limit = 12) {
  const data = await getPage(`${BASE}/books/ondeck?size=${limit}`, 'on deck')
  return data.content.map(mapBook)
}

export async function getNewSeries(limit = 12) {
  const data = await getPage(`${BASE}/series/new?size=${limit}`, 'new series')
  return data.content.filter(({ booksCount }) => booksCount > 0).map(mapSeries)
}

export async function getUpdatedSeries(limit = 12) {
  const data = await getPage(`${BASE}/series/updated?size=${limit}`, 'updated series')
  return data.content.filter(({ booksCount }) => booksCount > 0).map(mapSeries)
}

export async function getCollections() {
  const data = await getPage(`${BASE}/collections?unpaged=true`, 'collections')
  return data.content.map((item) => ({
    id: item.id,
    name: item.name,
    count: item.seriesIds?.length ?? 0,
    ordered: Boolean(item.ordered),
  }))
}

export async function getCollection(collectionId) {
  const [collection, page] = await Promise.all([
    getPage(`${BASE}/collections/${collectionId}`, 'collection'),
    getPage(`${BASE}/collections/${collectionId}/series?unpaged=true`, 'collection series'),
  ])
  return {
    id: collection.id,
    name: collection.name,
    ordered: Boolean(collection.ordered),
    items: page.content.map(mapSeries),
  }
}

export async function getReadLists() {
  const data = await getPage(`${BASE}/readlists?unpaged=true`, 'read lists')
  return data.content.map((item) => ({
    id: item.id,
    name: item.name,
    summary: item.summary ?? '',
    count: item.bookIds?.length ?? 0,
    ordered: Boolean(item.ordered),
  }))
}

export async function getReadList(readListId) {
  const [readList, page] = await Promise.all([
    getPage(`${BASE}/readlists/${readListId}`, 'read list'),
    getPage(`${BASE}/readlists/${readListId}/books?unpaged=true`, 'read list books'),
  ])
  return {
    id: readList.id,
    name: readList.name,
    summary: readList.summary ?? '',
    ordered: Boolean(readList.ordered),
    items: page.content.map(mapBook),
  }
}

function sortedStrings(values) {
  return [...new Set((values ?? []).filter((value) => typeof value === 'string' && value.trim()))]
    .sort((a, b) => a.localeCompare(b))
}

export async function getFilterOptions() {
  const headers = authHeaders()
  const [librariesRes, genresRes, tagsRes] = await Promise.all([
    fetch(`${BASE}/libraries`, { headers }),
    fetch(`${BASE}/genres`, { headers }),
    fetch(`${BASE}/tags/series`, { headers }),
  ])
  if (!librariesRes.ok) throw new Error('libraries ' + librariesRes.status)
  if (!genresRes.ok) throw new Error('genres ' + genresRes.status)
  if (!tagsRes.ok) throw new Error('tags ' + tagsRes.status)

  const [libraries, genres, tags] = await Promise.all([
    librariesRes.json(), genresRes.json(), tagsRes.json(),
  ])
  return {
    libraries: libraries
      .filter(({ id, name }) => id && name)
      .map(({ id, name }) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    genres: sortedStrings(genres),
    tags: sortedStrings(tags),
  }
}

export async function searchBooks(term) {
  const res = await fetch(`${BASE}/books?search=${encodeURIComponent(term)}&size=50`, { headers: authHeaders() })
  if (!res.ok) throw new Error('search books ' + res.status)
  const data = await res.json()
  return data.content.map(mapBook)
}

export async function getBooks(seriesId, direction = 'asc') {
  const sortDirection = direction === 'desc' ? 'desc' : 'asc'
  const res = await fetch(
    `${BASE}/series/${seriesId}/books?size=500&sort=metadata.numberSort,${sortDirection}`,
    { headers: authHeaders() },
  )
  if (!res.ok) throw new Error('books ' + res.status)
  const data = await res.json()
  return data.content.map(mapBook)
}

export async function getSeriesById(seriesId) {
  const res = await fetch(`${BASE}/series/${seriesId}`, { headers: authHeaders() })
  if (!res.ok) throw new Error('series ' + res.status)
  const series = await res.json()
  const metadata = series.metadata ?? {}
  const booksMetadata = series.booksMetadata ?? {}
  const cleanText = (value) => typeof value === 'string' ? value.trim() : ''
  const cleanList = (value) => Array.isArray(value)
    ? value.map(cleanText).filter(Boolean)
    : []

  return {
    id: series.id,
    name: cleanText(metadata.title) || series.name,
    booksCount: series.booksCount ?? 0,
    booksReadCount: series.booksReadCount ?? 0,
    booksUnreadCount: series.booksUnreadCount ?? 0,
    booksInProgressCount: series.booksInProgressCount ?? 0,
    metadata: {
      summary: cleanText(metadata.summary),
      publisher: cleanText(metadata.publisher),
      status: cleanText(metadata.status),
      language: cleanText(metadata.language),
      readingDirection: cleanText(metadata.readingDirection),
      ageRating: Number.isInteger(metadata.ageRating) ? metadata.ageRating : null,
      totalBookCount: Number.isInteger(metadata.totalBookCount) ? metadata.totalBookCount : null,
      genres: cleanList(metadata.genres),
      tags: cleanList(metadata.tags),
      alternateTitles: Array.isArray(metadata.alternateTitles)
        ? metadata.alternateTitles
          .map(({ label, title }) => ({ label: cleanText(label), title: cleanText(title) }))
          .filter(({ title }) => title)
        : [],
      links: Array.isArray(metadata.links)
        ? metadata.links
          .map(({ label, url }) => ({ label: cleanText(label), url: cleanText(url) }))
          .filter(({ url }) => /^https?:\/\//i.test(url))
        : [],
    },
    authors: Array.isArray(booksMetadata.authors)
      ? booksMetadata.authors
        .map(({ name, role }) => ({ name: cleanText(name), role: cleanText(role).toLowerCase() }))
        .filter(({ name }) => name)
      : [],
  }
}

export async function getPages(bookId) {
  const res = await fetch(`${BASE}/books/${bookId}/pages`, { headers: authHeaders() })
  if (!res.ok) throw new Error('pages ' + res.status)
  return res.json()
}

export function pageUrl(bookId, number) {
  return `${MEDIA_BASE}/books/${bookId}/pages/${number}`
}

export function thumbUrl(kind, id) {
  const resource = {
    series: 'series',
    book: 'books',
    collection: 'collections',
    readlist: 'readlists',
  }[kind] ?? 'books'
  return `${MEDIA_BASE}/${resource}/${id}/thumbnail`
}

export async function getBook(bookId) {
  const res = await fetch(`${BASE}/books/${bookId}`, { headers: authHeaders() })
  if (!res.ok) throw new Error('book ' + res.status)
  const b = await res.json()
  return {
    id: b.id, name: b.name, seriesId: b.seriesId,
    pagesCount: b.media?.pagesCount ?? 0, readProgress: b.readProgress ?? null,
  }
}

export async function saveProgress(bookId, page, completed) {
  const res = await fetch(`${BASE}/books/${bookId}/read-progress`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ page, completed }),
  })
  if (!res.ok) throw new Error('progress ' + res.status)
}

async function updateReadProgress(url, method, label, body) {
  const res = await fetch(url, {
    method,
    headers: authHeaders(body ? { 'Content-Type': 'application/json' } : {}),
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  if (!res.ok) throw new Error(`${label} ${res.status}`)
}

export function markBookRead(bookId) {
  return updateReadProgress(`${BASE}/books/${bookId}/read-progress`, 'PATCH', 'mark book read', { completed: true })
}

export function markBookUnread(bookId) {
  return updateReadProgress(`${BASE}/books/${bookId}/read-progress`, 'DELETE', 'mark book unread')
}

export function markSeriesRead(seriesId) {
  return updateReadProgress(`${BASE}/series/${seriesId}/read-progress`, 'POST', 'mark series read')
}

export function markSeriesUnread(seriesId) {
  return updateReadProgress(`${BASE}/series/${seriesId}/read-progress`, 'DELETE', 'mark series unread')
}
