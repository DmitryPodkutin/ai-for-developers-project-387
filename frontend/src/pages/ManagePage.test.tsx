import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EVENT_TYPES, flushAsyncWork, jsonResponse, renderApp } from '../test/support'

interface RecordedRequest {
  url: string
  method: string
  body?: string
}

async function recordRequest(input: RequestInfo | URL, init?: RequestInit): Promise<RecordedRequest> {
  if (input instanceof Request) {
    const body = await input.clone().text()
    return { url: input.url, method: input.method, body }
  }
  return {
    url: String(input),
    method: init?.method ?? 'GET',
    body: init?.body === undefined ? undefined : String(init.body),
  }
}

function createStatefulFetchMock() {
  const eventTypes = structuredClone(EVENT_TYPES)
  const calls: RecordedRequest[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = await recordRequest(input, init)
    calls.push(request)
    if (request.method === 'POST') {
      const created = { id: 'new-id', ...JSON.parse(request.body!) }
      eventTypes.push(created)
      return jsonResponse(created, 201)
    }
    if (request.method === 'PUT') {
      const id = request.url.split('/').pop()!
      const updated = eventTypes.find((eventType) => eventType.id === id)
      if (updated) {
        Object.assign(updated, JSON.parse(request.body!))
      }
      return jsonResponse(updated ?? {})
    }
    if (request.method === 'DELETE') {
      const id = request.url.split('/').pop()!
      const index = eventTypes.findIndex((eventType) => eventType.id === id)
      if (index !== -1) {
        eventTypes.splice(index, 1)
      }
      return new Response(null, { status: 204 })
    }
    return jsonResponse(eventTypes)
  })
  return { fetchMock, calls }
}

function createFetchMock(handle: (request: RecordedRequest) => Response) {
  const calls: RecordedRequest[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = await recordRequest(input, init)
    calls.push(request)
    return handle(request)
  })
  return { fetchMock, calls }
}

function findCall(calls: RecordedRequest[], method: string, url: string) {
  return calls.find((call) => call.method === method && call.url === url)
}

describe('страница админки типов встреч', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('показывает типы встреч, полученные через SDK из API', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(EVENT_TYPES)))

    renderApp('/manage')
    await flushAsyncWork()

    expect(screen.getByRole('heading', { name: 'Знакомство' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Консультация' })).toBeInTheDocument()
    expect(screen.getByText('15 минут')).toBeInTheDocument()
  })

  it('создаёт тип встречи через SDK', async () => {
    const { fetchMock, calls } = createStatefulFetchMock()
    vi.stubGlobal('fetch', fetchMock)

    renderApp('/manage')
    await flushAsyncWork()

    await userEvent.click(screen.getByRole('button', { name: 'Добавить тип встречи' }))
    await userEvent.type(screen.getByLabelText('Название'), 'Экспресс-созвон')
    await userEvent.type(screen.getByLabelText('Описание'), 'Один вопрос — один звонок.')
    await userEvent.type(screen.getByLabelText('Длительность (мин)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    await flushAsyncWork()

    const createCall = findCall(calls, 'POST', 'http://localhost:3000/api/event-types')
    expect(createCall).toBeDefined()
    expect(JSON.parse(createCall!.body!)).toEqual({
      title: 'Экспресс-созвон',
      description: 'Один вопрос — один звонок.',
      durationMinutes: 10,
    })
    expect(await screen.findByRole('heading', { name: 'Экспресс-созвон' })).toBeInTheDocument()
  })

  it('изменяет тип встречи через SDK', async () => {
    const { fetchMock, calls } = createStatefulFetchMock()
    vi.stubGlobal('fetch', fetchMock)

    renderApp('/manage')
    await flushAsyncWork()

    const card = screen.getByRole('heading', { name: 'Знакомство' }).closest('article')!
    await userEvent.click(within(card).getByRole('button', { name: 'Изменить' }))
    const titleInput = screen.getByLabelText('Название')
    await userEvent.clear(titleInput)
    await userEvent.type(titleInput, 'Знакомство с проектом')
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    await flushAsyncWork()

    const updateCall = findCall(calls, 'PUT', 'http://localhost:3000/api/event-types/intro-call')
    expect(updateCall).toBeDefined()
    expect(JSON.parse(updateCall!.body!)).toMatchObject({ title: 'Знакомство с проектом' })
    expect(
      await screen.findByRole('heading', { name: 'Знакомство с проектом' }),
    ).toBeInTheDocument()
  })

  it('удаляет тип встречи через SDK', async () => {
    const { fetchMock, calls } = createStatefulFetchMock()
    vi.stubGlobal('fetch', fetchMock)

    renderApp('/manage')
    await flushAsyncWork()

    const card = screen.getByRole('heading', { name: 'Знакомство' }).closest('article')!
    await userEvent.click(within(card).getByRole('button', { name: 'Удалить' }))
    await flushAsyncWork()

    expect(
      findCall(calls, 'DELETE', 'http://localhost:3000/api/event-types/intro-call'),
    ).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'Знакомство' })).not.toBeInTheDocument()
  })

  it('показывает понятную ошибку, когда API отклонил данные', async () => {
    const { fetchMock } = createFetchMock((request) => {
      if (request.method === 'POST') {
        return jsonResponse(
          { message: 'Название типа встречи обязательно и не должно быть пустым' },
          400,
        )
      }
      return jsonResponse(EVENT_TYPES)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderApp('/manage')
    await flushAsyncWork()

    await userEvent.click(screen.getByRole('button', { name: 'Добавить тип встречи' }))
    await userEvent.type(screen.getByLabelText('Название'), ' ')
    await userEvent.type(screen.getByLabelText('Описание'), 'Описание')
    await userEvent.type(screen.getByLabelText('Длительность (мин)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    await flushAsyncWork()

    expect(
      screen.getByText('Название типа встречи обязательно и не должно быть пустым'),
    ).toBeInTheDocument()
  })
})
