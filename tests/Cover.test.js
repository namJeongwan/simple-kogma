import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/svelte'
import Cover from '../src/components/Cover.svelte'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

test('shows a quiet placeholder until the thumbnail loads', async () => {
  const view = render(Cover, { props: { src: '/mock-cover.jpg', alt: 'Mock cover' } })
  const wrapper = view.getByRole('img', { name: 'Mock cover' })
  const image = wrapper.querySelector('img')

  expect(image.classList.contains('ready')).toBe(false)
  await fireEvent.load(image)
  expect(image.classList.contains('ready')).toBe(true)
})

test('retries a thumbnail that is still being generated', async () => {
  vi.useFakeTimers()
  const view = render(Cover, { props: { src: '/mock-cover.jpg', alt: 'Mock cover' } })
  const image = view.getByRole('img', { name: 'Mock cover' }).querySelector('img')

  await fireEvent.error(image)
  await vi.advanceTimersByTimeAsync(1000)

  expect(image.getAttribute('src')).toBe('/mock-cover.jpg?_r=1')
})
