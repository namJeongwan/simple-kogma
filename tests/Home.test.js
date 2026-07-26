import { beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/svelte'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import Home from '../src/routes/Home.svelte'
import * as api from '../src/lib/api.js'
import { locale } from '../src/lib/i18n.js'

beforeEach(() => {
  cleanup()
  vi.restoreAllMocks()
  locale.set('ko')
  vi.spyOn(api, 'getSeries').mockResolvedValue([])
  vi.spyOn(api, 'getFilterOptions').mockResolvedValue({ libraries: [], genres: [], tags: [] })
  vi.spyOn(api, 'searchBooks').mockResolvedValue([])
  vi.spyOn(api, 'getKeepReading').mockResolvedValue([])
  vi.spyOn(api, 'getOnDeck').mockResolvedValue([])
  vi.spyOn(api, 'getNewSeries').mockResolvedValue([])
  vi.spyOn(api, 'getUpdatedSeries').mockResolvedValue([])
  vi.spyOn(api, 'getMe').mockResolvedValue({ roles: ['ADMIN'] })
  vi.spyOn(api, 'getLastSync').mockResolvedValue('2026-07-23T04:00:00.000Z')
  vi.spyOn(api, 'syncLibraries').mockResolvedValue('2026-07-23T05:00:00.000Z')
  vi.spyOn(api, 'saveLocalePreference').mockResolvedValue()
  vi.spyOn(api, 'logout').mockResolvedValue()
})

test('language button switches locale and saves the user preference', async () => {
  const view = render(Home)
  await fireEvent.click(await view.findByRole('button', { name: '언어 변경' }))

  expect(api.saveLocalePreference).toHaveBeenCalledWith('en')
  await waitFor(() => expect(view.getByText('My comics')).toBeTruthy())
})

test('dashboard opens on the same origin in the current history context', async () => {
  const view = render(Home)
  const dashboard = await view.findByTitle('관리자 설정 (Komga)')

  expect(dashboard.getAttribute('target')).toBeNull()
  expect(dashboard.getAttribute('href')).toBe('/komga/')
})

test('admin can start a sync and sees the shared timestamp', async () => {
  const view = render(Home)
  await waitFor(() => expect(view.getByText(/최근 수동 동기화:/)).toBeTruthy())

  await fireEvent.click(view.getByRole('button', { name: '라이브러리 동기화' }))

  expect(api.syncLibraries).toHaveBeenCalledOnce()
  await waitFor(() => expect(view.getByText(/최근 수동 동기화:/).textContent).not.toContain('없음'))
})

test('uses a neutral item count for a series', async () => {
  api.getSeries.mockResolvedValue([{ id: 's1', name: 'Mock Series', booksCount: 3 }])
  const view = render(Home)
  expect(await view.findByText('3개')).toBeTruthy()
})

test('shows Komga convenience shelves and library shortcuts', async () => {
  api.getKeepReading.mockResolvedValue([{
    id: 'b1', name: 'Mock Chapter', seriesTitle: 'Mock Series', pagesCount: 20,
    readProgress: { page: 4, completed: false },
  }])
  api.getOnDeck.mockResolvedValue([{ id: 'b2', name: 'Next Chapter', seriesTitle: 'Mock Series' }])
  api.getNewSeries.mockResolvedValue([{ id: 's1', name: 'New Mock Series', booksCount: 3 }])
  api.getUpdatedSeries.mockResolvedValue([{ id: 's2', name: 'Updated Mock Series', booksCount: 2 }])

  const view = render(Home)

  expect(await view.findByText('이어보기')).toBeTruthy()
  expect(view.getByText('Mock Chapter')).toBeTruthy()
  expect(view.getByText('Next Chapter')).toBeTruthy()
  expect(view.getByText('New Mock Series')).toBeTruthy()
  expect(view.getByText('Updated Mock Series')).toBeTruthy()
  expect(view.getByRole('link', { name: /컬렉션/ }).getAttribute('href')).toBe('#/collections')
  expect(view.getByRole('link', { name: /읽기 목록/ }).getAttribute('href')).toBe('#/readlists')
})

test('hides series that Komga has not populated yet', async () => {
  api.getSeries.mockResolvedValue([
    { id: 'pending', name: 'Pending Series', booksCount: 0 },
    { id: 'ready', name: 'Ready Series', booksCount: 3 },
  ])
  const view = render(Home)

  expect(await view.findByText('Ready Series')).toBeTruthy()
  expect(view.queryByText('Pending Series')).toBeNull()
})

test('keeps the iOS search field at a non-zooming font size', () => {
  const source = readFileSync(resolve('src/routes/Home.svelte'), 'utf8')

  expect(source).toMatch(/\.searchbar input\s*\{[^}]*font-size:\s*16px/s)
})

test('applies a genre through the mobile filter sheet', async () => {
  api.getFilterOptions.mockResolvedValue({
    libraries: [{ id: 'l1', name: 'Library A' }],
    genres: ['Genre A', 'Genre B'],
    tags: ['Tag A'],
  })
  const view = render(Home)

  await fireEvent.click(view.getByRole('button', { name: '필터' }))
  await fireEvent.click(await view.findByRole('button', { name: 'Genre A' }))
  await fireEvent.click(view.getByRole('button', { name: '적용' }))

  await waitFor(() => expect(api.getSeries).toHaveBeenLastCalledWith('', {
    libraryIds: [],
    genres: ['Genre A'],
    tags: [],
    statuses: [],
    readStatuses: [],
  }))
  expect(api.searchBooks).not.toHaveBeenCalled()
})

test('user can sign out from the home screen', async () => {
  const view = render(Home)
  await fireEvent.click(await view.findByRole('button', { name: '로그아웃' }))
  expect(api.logout).toHaveBeenCalledOnce()
})
