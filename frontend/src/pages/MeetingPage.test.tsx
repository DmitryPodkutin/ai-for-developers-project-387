import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushAsyncWork, renderApp } from '../test/support'

const MEETING = {
  id: 'meeting-1',
  secretId: 'secret-1',
  eventTypeId: 'intro-call',
  guestName: 'Мария Иванова',
  guestEmail: 'maria@example.com',
  start: '2030-12-14T09:00:00+03:00',
  end: '2030-12-14T09:15:00+03:00',
  status: 'active',
  eventTypeTitle: 'Знакомство',
  eventTypeDurationMinutes: 15,
}

const MEETING_URL = 'http://localhost:3000/api/meetings/secret-1'
const CANCEL_URL = 'http://localhost:3000/api/meetings/secret-1/cancellation'

function meetingViewResponse(meeting: typeof MEETING) {
  return new Response(JSON.stringify(meeting), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

describe('страница Встречи', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('показывает Встречу по Ссылке и отменяет её', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input)
      if (url === MEETING_URL) {
        return meetingViewResponse(MEETING)
      }
      if (url === CANCEL_URL) {
        return meetingViewResponse({ ...MEETING, status: 'cancelled' })
      }
      throw new Error(`unexpected url: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderApp('/meeting/secret-1')
    await flushAsyncWork()

    expect(screen.getByRole('heading', { name: 'Ваша встреча' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Знакомство' })).toBeInTheDocument()
    expect(screen.getByText('15 минут')).toBeInTheDocument()
    expect(screen.getByText('14 декабря 2030 г., 09:00 – 09:15')).toBeInTheDocument()

    const cancelButton = screen.getByRole('button', { name: 'Отменить' })
    expect(cancelButton).toBeEnabled()
    fireEvent.click(cancelButton)
    await flushAsyncWork()

    // Отмена ушла на правильную ручку через SDK
    const urls = fetchMock.mock.calls.map(([input]) =>
      input instanceof Request ? input.url : String(input),
    )
    expect(urls).toContain(CANCEL_URL)

    expect(
      screen.getByText('Встреча отменена. Это время снова свободно в календаре.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Отменить' })).not.toBeInTheDocument()
  })

  it('показывает уже отменённую Встречу без кнопки отмены', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => meetingViewResponse({ ...MEETING, status: 'cancelled' })),
    )

    renderApp('/meeting/secret-1')
    await flushAsyncWork()

    expect(
      screen.getByText('Встреча отменена. Это время снова свободно в календаре.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Отменить' })).not.toBeInTheDocument()
  })

  it('деактивирует кнопку, если Встреча уже началась', async () => {
    // Начало в прошлом относительно реального «сейчас» теста
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        meetingViewResponse({
          ...MEETING,
          start: '2020-12-14T09:00:00+03:00',
          end: '2020-12-14T09:15:00+03:00',
        }),
      ),
    )

    renderApp('/meeting/secret-1')
    await flushAsyncWork()

    expect(screen.getByRole('button', { name: 'Отменить' })).toBeDisabled()
    expect(screen.getByText('Встреча уже началась — отменить её нельзя.')).toBeInTheDocument()
  })

  it('сообщает об отсутствии Встречи по неверной ссылке', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ message: 'Встреча не найдена. Проверьте ссылку.' }), {
          status: 404,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    )

    renderApp('/meeting/no-such-secret')
    await flushAsyncWork()

    expect(
      screen.getByText('Встреча не найдена. Проверьте ссылку — возможно, в ней опечатка.'),
    ).toBeInTheDocument()
  })

  it('сообщает понятную ошибку при повторной отмене (409)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = input instanceof Request ? input.url : String(input)
        if (url === MEETING_URL) {
          return meetingViewResponse(MEETING)
        }
        if (url === CANCEL_URL) {
          return new Response(JSON.stringify({ message: 'Встреча уже отменена' }), {
            status: 409,
            headers: { 'content-type': 'application/json' },
          })
        }
        throw new Error(`unexpected url: ${url}`)
      }),
    )

    renderApp('/meeting/secret-1')
    await flushAsyncWork()

    fireEvent.click(screen.getByRole('button', { name: 'Отменить' }))
    await flushAsyncWork()

    expect(
      screen.getByText('Встречу уже нельзя отменить — обновите страницу.'),
    ).toBeInTheDocument()
  })
})
