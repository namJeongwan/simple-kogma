import { beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/svelte'
import Reader from '../src/routes/Reader.svelte'
import * as api from '../src/lib/api.js'
import { locale } from '../src/lib/i18n.js'
import * as router from 'svelte-spa-router'

vi.mock('svelte-spa-router', () => ({ push: vi.fn(), replace: vi.fn() }))

class FakeIntersectionObserver {
  constructor(callback) { this.callback = callback }
  observe() {}
  disconnect() {}
}

const pages = Array.from({ length: 5 }, (_, i) => ({ number: i + 1, width: 800, height: 1200 }))

beforeEach(() => {
  locale.set('ko')
  cleanup()
  vi.restoreAllMocks()
  vi.clearAllMocks()
  localStorage.clear()
  localStorage.setItem('reader-mode', 'scroll')
  global.IntersectionObserver = FakeIntersectionObserver
  global.requestAnimationFrame = (callback) => { callback(); return 1 }
  window.scrollTo = vi.fn()
  Element.prototype.animate = vi.fn(() => ({ cancel: vi.fn(), finished: Promise.resolve() }))
  Element.prototype.scrollIntoView = vi.fn()
  vi.spyOn(api, 'getPages').mockResolvedValue(pages)
  vi.spyOn(api, 'getBooks').mockResolvedValue([
    { id: 'b17', name: '17화' },
    { id: 'b18', name: '18화' },
  ])
  vi.spyOn(api, 'saveProgress').mockResolvedValue(undefined)
})

test('restores the saved scroll position and loads from that page first', async () => {
  vi.spyOn(api, 'getBook').mockResolvedValue({
    id: 'b17', name: '17화', seriesId: 'series', pagesCount: 5,
    readProgress: { page: 3, completed: false },
  })

  const { container } = render(Reader, { props: { params: { id: 'b17' } } })

  await waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalled())
  expect(Element.prototype.scrollIntoView.mock.contexts[0].dataset.page).toBe('3')

  const image = (page) => container.querySelector(`img[alt="p${page}"]`)
  await waitFor(() => expect(image(3).getAttribute('src')).toContain('/books/b17/pages/3'))
  expect(image(1).hasAttribute('src')).toBe(false)
  expect(image(4).hasAttribute('src')).toBe(false)

  await fireEvent.load(image(3))
  await waitFor(() => expect(image(4).getAttribute('src')).toContain('/books/b17/pages/4'))
  await fireEvent.load(image(4))
  await waitFor(() => expect(image(5).getAttribute('src')).toContain('/books/b17/pages/5'))
  await fireEvent.load(image(5))
  await waitFor(() => expect(image(1).getAttribute('src')).toContain('/books/b17/pages/1'))
})

test('replaces page image URLs when the route moves to another book', async () => {
  vi.spyOn(api, 'getBook').mockImplementation(async (id) => ({
    id, name: id === 'b17' ? '17화' : '18화', seriesId: 'series', pagesCount: 5,
    readProgress: { page: 1, completed: false },
  }))

  const view = render(Reader, { props: { params: { id: 'b17' } } })
  await waitFor(() => expect(view.container.querySelector('img[src]')?.getAttribute('src')).toContain('/books/b17/'))

  await view.rerender({ params: { id: 'b18' } })

  await waitFor(() => expect(view.container.querySelector('img[src]')?.getAttribute('src')).toContain('/books/b18/'))
  expect([...view.container.querySelectorAll('img')].some((img) => img.getAttribute('src')?.includes('/books/b17/'))).toBe(false)
})

test('replaces reader history when moving to the next book', async () => {
  vi.spyOn(api, 'getBook').mockResolvedValue({
    id: 'b17', name: '17화', seriesId: 'series', pagesCount: 5,
    readProgress: { page: 1, completed: false },
  })

  const view = render(Reader, { props: { params: { id: 'b17' } } })
  await waitFor(() => expect(view.container.querySelector('.scroll')).not.toBeNull())
  await fireEvent.click(view.container.querySelector('.scroll'))

  const next = await view.findByRole('button', { name: '다음' })
  await waitFor(() => expect(next.disabled).toBe(false))
  await fireEvent.click(next)

  expect(router.replace).toHaveBeenCalledWith('/book/b18')
  expect(router.push).not.toHaveBeenCalled()
})

test('turns paged views with left and right arrow keys', async () => {
  localStorage.setItem('reader-mode', 'paged')
  vi.spyOn(api, 'getBook').mockResolvedValue({
    id: 'b17', name: '17화', seriesId: 'series', pagesCount: 5,
    readProgress: { page: 1, completed: false },
  })

  const view = render(Reader, { props: { params: { id: 'b17' } } })
  await waitFor(() => expect(view.container.querySelector('.slide img')?.getAttribute('alt')).toBe('p1'))

  await fireEvent.keyDown(window, { key: 'ArrowRight' })
  await waitFor(() => expect(view.container.querySelector('.slide img')?.getAttribute('alt')).toBe('p2'))

  await fireEvent.keyDown(window, { key: 'ArrowLeft' })
  await waitFor(() => expect(view.container.querySelector('.slide img')?.getAttribute('alt')).toBe('p1'))
})

test('reverses arrow-key page turns for right-to-left reading', async () => {
  localStorage.setItem('reader-mode', 'paged')
  localStorage.setItem('reader-dir', 'rtl')
  vi.spyOn(api, 'getBook').mockResolvedValue({
    id: 'b17', name: '17화', seriesId: 'series', pagesCount: 5,
    readProgress: { page: 1, completed: false },
  })

  const view = render(Reader, { props: { params: { id: 'b17' } } })
  await waitFor(() => expect(view.container.querySelector('.slide img')?.getAttribute('alt')).toBe('p1'))

  await fireEvent.keyDown(window, { key: 'ArrowLeft' })
  await waitFor(() => expect(view.container.querySelector('.slide img')?.getAttribute('alt')).toBe('p2'))
})

test('moves scroll mode to the adjacent visible page with arrow keys', async () => {
  vi.spyOn(api, 'getBook').mockResolvedValue({
    id: 'b17', name: '17화', seriesId: 'series', pagesCount: 5,
    readProgress: { page: 1, completed: false },
  })

  const view = render(Reader, { props: { params: { id: 'b17' } } })
  await waitFor(() => expect(view.container.querySelector('[data-view="1"]')).not.toBeNull())
  Element.prototype.scrollIntoView.mockClear()

  await fireEvent.keyDown(window, { key: 'ArrowRight' })

  await waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalled())
  expect(Element.prototype.scrollIntoView.mock.contexts.at(-1).dataset.view).toBe('1')
})

test('does not capture arrow keys from interactive controls', async () => {
  localStorage.setItem('reader-mode', 'paged')
  vi.spyOn(api, 'getBook').mockResolvedValue({
    id: 'b17', name: '17화', seriesId: 'series', pagesCount: 5,
    readProgress: { page: 1, completed: false },
  })

  const view = render(Reader, { props: { params: { id: 'b17' } } })
  await waitFor(() => expect(view.container.querySelector('.slide img')?.getAttribute('alt')).toBe('p1'))
  const settingsButton = document.createElement('button')
  settingsButton.textContent = 'Mock control'
  view.container.append(settingsButton)

  settingsButton.focus()
  await fireEvent.keyDown(settingsButton, { key: 'ArrowRight' })

  expect(view.container.querySelector('.slide img')?.getAttribute('alt')).toBe('p1')
})

test('restores the preferred scroll width', async () => {
  localStorage.setItem('reader-width', '600')
  vi.spyOn(api, 'getBook').mockResolvedValue({
    id: 'b17', name: '17화', seriesId: 'series', pagesCount: 5,
    readProgress: { page: 1, completed: false },
  })

  const view = render(Reader, { props: { params: { id: 'b17' } } })
  const scroll = await waitFor(() => view.container.querySelector('.scroll'))

  expect(scroll.style.getPropertyValue('--reader-width')).toBe('600px')
})

test('back button exits directly to the current series', async () => {
  vi.spyOn(api, 'getBook').mockResolvedValue({
    id: 'b17', name: '17화', seriesId: 'series', pagesCount: 5,
    readProgress: { page: 1, completed: false },
  })
  const historyBack = vi.spyOn(window.history, 'back')

  const view = render(Reader, { props: { params: { id: 'b17' } } })
  await waitFor(() => expect(view.container.querySelector('.scroll')).not.toBeNull())
  await fireEvent.click(view.container.querySelector('.scroll'))
  await fireEvent.click(await view.findByRole('button', { name: '뒤로' }))

  expect(router.replace).toHaveBeenCalledWith('/series/series')
  expect(historyBack).not.toHaveBeenCalled()
  expect(router.push).not.toHaveBeenCalled()
})
