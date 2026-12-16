import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushAsyncWork, jsonResponse, renderApp } from '../test/support'

const MEETINGS = [
  {
    id: 'meeting-1',
    eventTypeId: 'intro-call',
    guestName: 'Мария Иванова',
    guestEmail: 'maria@example.com',
    start: '2026-12-14T10:00:00+03:00',
    end: '2026-12-14T10:15:00+03:00',
    eventTypeTitle: 'Знакомство',
    eventTypeDurationMinutes: 15,
  },
  {
    id: 'meeting-2',
    eventTypeId: 'consultation',
    guestName: 'Пётр Сидоров',
    guestEmail: 'petr@example.com',
    start: '2026-12-16T09:30:00+03:00',
    end: '2026-12-16T10:00:00+03:00',
    eventTypeTitle: 'Консультация',
    eventTypeDurationMinutes: 30,
  },
]

describe('страница предстоящих событий', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('загружает предстоящие встречи через SDK и показывает их в одном списке', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input)
      expect(url).toContain('/api/meetings')
      return jsonResponse(MEETINGS)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderApp('/events')
    await flushAsyncWork()

    expect(fetchMock).toHaveBeenCalled()
    expect(screen.getByText('Мария Иванова')).toBeInTheDocument()
    expect(screen.getByText('maria@example.com')).toBeInTheDocument()
    expect(screen.getByText('Пётр Сидоров')).toBeInTheDocument()
    expect(screen.getByText('Знакомство')).toBeInTheDocument()
    expect(screen.getByText('Консультация')).toBeInTheDocument()
  })

  it('показывает дату и время встречи по Europe/Moscow', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(MEETINGS)))

    renderApp('/events')
    await flushAsyncWork()

    expect(screen.getByText('14 декабря 2026 г.')).toBeInTheDocument()
    expect(screen.getByText('10:00 – 10:15')).toBeInTheDocument()
    expect(screen.getByText('16 декабря 2026 г.')).toBeInTheDocument()
    expect(screen.getByText('09:30 – 10:00')).toBeInTheDocument()
  })

  it('показывает длительность типа встречи', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(MEETINGS)))

    renderApp('/events')
    await flushAsyncWork()

    expect(screen.getByText('15 минут')).toBeInTheDocument()
    expect(screen.getByText('30 минут')).toBeInTheDocument()
  })

  it('сообщает об отсутствии встреч, когда список пуст', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([])))

    renderApp('/events')
    await flushAsyncWork()

    expect(screen.getByText(/Нет предстоящих событий/)).toBeInTheDocument()
  })

  it('показывает сообщение об ошибке, если API недоступен', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ message: 'fail' }, 500)))

    renderApp('/events')
    await flushAsyncWork()

    expect(screen.getByText(/Не удалось загрузить/)).toBeInTheDocument()
  })
})
