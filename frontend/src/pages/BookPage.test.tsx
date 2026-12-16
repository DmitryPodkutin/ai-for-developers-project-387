import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EVENT_TYPES, flushAsyncWork, renderApp } from '../test/support'

describe('страница записи', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('показывает типы встреч, полученные через SDK из API', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL) =>
      new Response(JSON.stringify(EVENT_TYPES), {
        headers: { 'content-type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    renderApp('/book')
    await flushAsyncWork()

    expect(screen.getByRole('heading', { name: 'Знакомство' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Консультация' })).toBeInTheDocument()
    expect(screen.getByText('Короткий звонок, чтобы познакомиться.')).toBeInTheDocument()
    expect(screen.getByText('15 минут')).toBeInTheDocument()
    expect(screen.getByText('30 минут')).toBeInTheDocument()

    const [input] = fetchMock.mock.calls[0]
    const requestedUrl = input instanceof Request ? input.url : String(input)
    expect(requestedUrl).toBe('http://localhost:3000/api/event-types')
  })

  it('сообщает, когда типов встреч нет', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify([]), {
          headers: { 'content-type': 'application/json' },
        }),
      ),
    )

    renderApp('/book')
    await flushAsyncWork()

    expect(screen.getByText('Пока нет доступных видов звонков. Загляните позже.')).toBeInTheDocument()
  })

  it('сообщает об ошибке, если API недоступен', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down')
      }),
    )

    renderApp('/book')
    await flushAsyncWork()

    expect(
      screen.getByText('Не удалось загрузить типы встреч. Попробуйте позже.'),
    ).toBeInTheDocument()
  })
})

describe('календарь доступности на странице записи', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const SLOTS = [
    { start: '2026-12-14T09:00:00+03:00', end: '2026-12-14T09:15:00+03:00' },
    { start: '2026-12-14T09:30:00+03:00', end: '2026-12-14T09:45:00+03:00' },
    { start: '2026-12-15T10:00:00+03:00', end: '2026-12-15T10:15:00+03:00' },
  ]

  function stubApi() {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input)
      if (url === 'http://localhost:3000/api/event-types') {
        return new Response(JSON.stringify(EVENT_TYPES), {
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url === 'http://localhost:3000/api/event-types/intro-call/availability') {
        return new Response(JSON.stringify(SLOTS), {
          headers: { 'content-type': 'application/json' },
        })
      }
      throw new Error(`unexpected url: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  it('показывает свободные слоты выбранного типа встречи через SDK', async () => {
    stubApi()

    renderApp('/book')
    await flushAsyncWork()

    fireEvent.click(screen.getByRole('button', { name: 'Выбрать «Знакомство»' }))
    await flushAsyncWork()

    // Дни окна записи
    expect(screen.getByRole('button', { name: '14 декабря' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '15 декабря' })).toBeInTheDocument()

    // День выбран автоматически первый — показаны его слоты
    expect(screen.getByRole('button', { name: '09:00–09:15' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '09:30–09:45' })).toBeInTheDocument()

    // Слоты другого дня не показаны, пока день не выбран
    expect(screen.queryByRole('button', { name: '10:00–10:15' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '15 декабря' }))
    expect(screen.getByRole('button', { name: '10:00–10:15' })).toBeInTheDocument()

    // Выбор слота сохраняется
    fireEvent.click(screen.getByRole('button', { name: '10:00–10:15' }))
    expect(screen.getByText('Знакомство — 15 декабря, 10:00–10:15')).toBeInTheDocument()
  })

  it('запрашивает доступность выбранного типа встречи через SDK', async () => {
    const fetchMock = stubApi()

    renderApp('/book')
    await flushAsyncWork()
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать «Знакомство»' }))
    await flushAsyncWork()

    const urls = fetchMock.mock.calls.map(([input]) =>
      input instanceof Request ? input.url : String(input),
    )
    expect(urls).toContain('http://localhost:3000/api/event-types/intro-call/availability')
  })

  it('сообщает об ошибке, если доступность недоступна', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = input instanceof Request ? input.url : String(input)
        if (url === 'http://localhost:3000/api/event-types') {
          return new Response(JSON.stringify(EVENT_TYPES), {
            headers: { 'content-type': 'application/json' },
          })
        }
        throw new Error('network down')
      }),
    )

    renderApp('/book')
    await flushAsyncWork()
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать «Знакомство»' }))
    await flushAsyncWork()

    expect(
      screen.getByText('Не удалось загрузить свободные слоты. Попробуйте позже.'),
    ).toBeInTheDocument()
  })
})

describe('форма подтверждения бронирования', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const SLOTS = [
    { start: '2026-12-14T09:00:00+03:00', end: '2026-12-14T09:15:00+03:00' },
    { start: '2026-12-14T09:30:00+03:00', end: '2026-12-14T09:45:00+03:00' },
  ]

  const MEETING = {
    id: 'meeting-1',
    secretId: 'secret-1',
    eventTypeId: 'intro-call',
    guestName: 'Мария Иванова',
    guestEmail: 'maria@example.com',
    start: '2026-12-14T09:00:00+03:00',
    end: '2026-12-14T09:15:00+03:00',
    status: 'active',
  }

  async function selectSlot(fetchMock: ReturnType<typeof vi.fn>) {
    renderApp('/book')
    await flushAsyncWork()
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать «Знакомство»' }))
    await flushAsyncWork()
    fireEvent.click(screen.getByRole('button', { name: '09:00–09:15' }))
    return fetchMock
  }

  function stubApi(bookingResponse: () => Response) {
    const bookingBodies: string[] = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input)
      if (url === 'http://localhost:3000/api/event-types') {
        return new Response(JSON.stringify(EVENT_TYPES), {
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url === 'http://localhost:3000/api/event-types/intro-call/availability') {
        return new Response(JSON.stringify(SLOTS), {
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url === 'http://localhost:3000/api/event-types/intro-call/bookings') {
        if (input instanceof Request) {
          bookingBodies.push(await input.text())
        } else {
          bookingBodies.push(String(init?.body ?? ''))
        }
        return bookingResponse()
      }
      throw new Error(`unexpected url: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return { fetchMock, bookingBodies }
  }

  it('показывает форму подтверждения после выбора слота', async () => {
    const { fetchMock } = stubApi(() => new Response(JSON.stringify(MEETING), { status: 201 }))
    await selectSlot(fetchMock)

    expect(screen.getByLabelText(/Ваше имя/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Email/)).toBeInTheDocument()
    expect(screen.getByText('Тема разговора: Знакомство')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Забронировать' })).toBeInTheDocument()
  })

  it('создаёт бронирование через SDK и показывает экран успеха', async () => {
    const { fetchMock, bookingBodies } = stubApi(
      () =>
        new Response(JSON.stringify(MEETING), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        }),
    )
    await selectSlot(fetchMock)

    fireEvent.change(screen.getByLabelText(/Ваше имя/), {
      target: { value: 'Мария Иванова' },
    })
    fireEvent.change(screen.getByLabelText(/Email/), {
      target: { value: 'maria@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Забронировать' }))
    await flushAsyncWork()

    expect(bookingBodies.length).toBe(1)
    const body = JSON.parse(bookingBodies[0])
    expect(body).toEqual({
      guestName: 'Мария Иванова',
      guestEmail: 'maria@example.com',
      start: '2026-12-14T09:00:00+03:00',
      end: '2026-12-14T09:15:00+03:00',
    })

    expect(screen.getByRole('heading', { name: 'Встреча забронирована' })).toBeInTheDocument()
    expect(screen.getByText('Формат: Знакомство')).toBeInTheDocument()
    expect(screen.getByText('14 декабря, 09:00–09:15')).toBeInTheDocument()
    expect(screen.getByText(/мы отправим подтверждение на maria@example.com/i)).toBeInTheDocument()
    expect(screen.getByText('Сохраните ссылку на встречу — по ней можно отменить запись:')).toBeInTheDocument()
    const meetingLink = screen.getByRole('link', { name: 'Ссылка на встречу' })
    expect(meetingLink).toHaveAttribute('href', '/meeting/secret-1')
  })

  it('показывает понятное сообщение при конфликте и обновляет доступность', async () => {
    const { fetchMock } = stubApi(() =>
      new Response(JSON.stringify({ message: 'Это время уже занято' }), {
        status: 409,
        headers: { 'content-type': 'application/json' },
      }),
    )
    await selectSlot(fetchMock)

    fireEvent.change(screen.getByLabelText(/Ваше имя/), {
      target: { value: 'Мария Иванова' },
    })
    fireEvent.change(screen.getByLabelText(/Email/), {
      target: { value: 'maria@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Забронировать' }))
    await flushAsyncWork()

    expect(
      screen.getByText('Это время уже заняли. Выберите другой слот.'),
    ).toBeInTheDocument()
    // доступность перезагружена
    const availabilityCalls = fetchMock.mock.calls.filter(([input]) =>
      String(input instanceof Request ? input.url : input).endsWith(
        '/api/event-types/intro-call/availability',
      ),
    )
    expect(availabilityCalls.length).toBe(2)
  })
})
