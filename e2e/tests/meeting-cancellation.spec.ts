import { expect, test } from '@playwright/test'

interface BookedMeeting {
  id: string
  secretId: string
  eventTypeId: string
  start: string
  end: string
}

const GUEST_NAME = 'Анна Смирнова'
const GUEST_EMAIL = 'anna@example.com'

const SLOT_TIME_PATTERN = /^\d{2}:\d{2}–\d{2}:\d{2}$/

let booked: BookedMeeting | undefined

test.describe.serial('Отмена гостьевой записи по Ссылке на Встречу', () => {
  test('гость бронирует слот и получает Ссылку на Встречу', async ({ page }) => {
    const bookingResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/bookings') && response.request().method() === 'POST',
    )

    await page.goto('/book')

    const chooseButtons = page.getByRole('button', { name: /^Выбрать «/ })
    await expect(chooseButtons.first()).toBeVisible()
    await chooseButtons.nth(1).click()

    await expect(page.getByRole('heading', { name: /^Свободные слоты:/ })).toBeVisible()

    const dayButtons = page.getByRole('button', { name: /^\d{1,2} [а-яё]+$/u })
    await expect(dayButtons.first()).toBeVisible()
    await dayButtons.first().click()

    const slotButton = page.getByRole('button', { name: SLOT_TIME_PATTERN }).first()
    await expect(slotButton).toBeVisible()
    await slotButton.click()

    await page.locator('#booking-guest-name').fill(GUEST_NAME)
    await page.locator('#booking-guest-email').fill(GUEST_EMAIL)
    await page.getByRole('button', { name: 'Забронировать', exact: true }).click()

    const response = await bookingResponse
    expect(response.status()).toBe(201)
    booked = (await response.json()) as BookedMeeting
    expect(booked.secretId).toBeTruthy()

    await expect(page.getByRole('heading', { name: 'Встреча забронирована' })).toBeVisible()
    const meetingLink = page.getByRole('link', { name: 'Ссылка на встречу' })
    await expect(meetingLink).toHaveAttribute('href', `/meeting/${booked.secretId}`)
    await meetingLink.click()

    await expect(page.getByRole('heading', { name: 'Ваша встреча' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Отменить', exact: true })).toBeEnabled()
  })

  test('гость отменяет Встречу по Ссылке, слот освобождается и доступен снова', async ({
    page,
    request,
  }) => {
    expect(booked).toBeDefined()
    const { eventTypeId, secretId, start, end } = booked!

    await page.goto(`/meeting/${secretId}`)
    await page.getByRole('button', { name: 'Отменить', exact: true }).click()

    await expect(
      page.getByText('Встреча отменена. Это время снова свободно в календаре.'),
    ).toBeVisible()

    // Слот снова виден свободным в календаре доступности
    const availabilityResponse = await request.get(`/api/event-types/${eventTypeId}/availability`)
    expect(availabilityResponse.ok()).toBeTruthy()
    const slots = (await availabilityResponse.json()) as { start: string; end: string }[]
    expect(slots.some((slot) => slot.start === start && slot.end === end)).toBe(true)

    // На освобождённый слот можно записаться снова
    const rebookResponse = await request.post(`/api/event-types/${eventTypeId}/bookings`, {
      data: {
        guestName: 'Пётр Петров',
        guestEmail: 'petr@example.com',
        start,
        end,
      },
    })
    expect(rebookResponse.status()).toBe(201)
  })

  test('отменённая Встреча исчезает из предстоящих событий владельца', async ({ page }) => {
    expect(booked).toBeDefined()

    await page.goto('/events')
    await expect(page.getByText(GUEST_NAME)).toHaveCount(0)
  })

  test('отмена по несуществующей ссылке сообщает об отсутствии Встречи', async ({ page }) => {
    const response = await page.request.post('/api/meetings/no-such-secret/cancellation')
    expect(response.status()).toBe(404)

    await page.goto('/meeting/no-such-secret')
    await expect(
      page.getByText('Встреча не найдена. Проверьте ссылку — возможно, в ней опечатка.'),
    ).toBeVisible()
  })
})
