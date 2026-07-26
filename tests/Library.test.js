import { beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render } from '@testing-library/svelte'
import Collections from '../src/routes/Collections.svelte'
import Collection from '../src/routes/Collection.svelte'
import ReadLists from '../src/routes/ReadLists.svelte'
import ReadList from '../src/routes/ReadList.svelte'
import * as api from '../src/lib/api.js'
import { locale } from '../src/lib/i18n.js'

beforeEach(() => {
  cleanup()
  vi.restoreAllMocks()
  locale.set('en')
})

test('browses collections and collection series', async () => {
  vi.spyOn(api, 'getCollections').mockResolvedValue([
    { id: 'c1', name: 'Collection A', count: 2 },
  ])
  vi.spyOn(api, 'getCollection').mockResolvedValue({
    id: 'c1', name: 'Collection A', items: [{ id: 's1', name: 'Series A', booksCount: 2 }],
  })

  const index = render(Collections)
  expect(await index.findByRole('link', { name: /Collection A/ })).toBeTruthy()
  cleanup()

  const detail = render(Collection, { props: { params: { id: 'c1' } } })
  expect(await detail.findByText('Series A')).toBeTruthy()
})

test('browses read lists and their books', async () => {
  vi.spyOn(api, 'getReadLists').mockResolvedValue([
    { id: 'r1', name: 'Reading Plan', summary: 'Mock summary', count: 1 },
  ])
  vi.spyOn(api, 'getReadList').mockResolvedValue({
    id: 'r1', name: 'Reading Plan', summary: 'Mock summary',
    items: [{ id: 'b1', name: 'Book A', seriesTitle: 'Series A' }],
  })

  const index = render(ReadLists)
  expect(await index.findByRole('link', { name: /Reading Plan/ })).toBeTruthy()
  cleanup()

  const detail = render(ReadList, { props: { params: { id: 'r1' } } })
  expect(await detail.findByText('Book A')).toBeTruthy()
  expect(detail.getByText('Mock summary')).toBeTruthy()
})
