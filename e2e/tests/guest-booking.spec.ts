import { expect, test } from '@playwright/test'

interface BookedSlot {
  eventTypeId: string
  guestName: string
  guestEmail: string
  start: string
  end: string
}

const GUEST_NAME = 'Мария Иванова'
const GUEST_EMAIL = 'maria@example.com'

const SLOT_TIME_PATTERN = /^\d{2}:\d{2}–\d{2}:\d{2}$/

let booked: BookedSlot | undefined

test.describe.serial('Сценарий гостя', () => {
  test('гость выбирает тип, слот и бронирует встречу', async ({ page }) => {
    const bookingResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/bookings') && response.request().method() === 'POST',
    )

    await page.goto('/book')

    const chooseButtons = page.getByRole('button', { name: /^Выбрать «/ })
    await expect(chooseButtons.first()).toBeVisible()
    await expect(chooseButtons).toHaveCount(3)
    await chooseButtons.first().click()

    await expect(page.getByRole('heading', { name: /^Свободные слоты:/ })).toBeVisible()

    const dayButtons = page.getByRole('button', { name: /^\d{1,2} [а-яё]+$/u })
    await expect(dayButtons.first()).toBeVisible()
    await dayButtons.first().click()

    const slotButton = page.getByRole('button', { name: SLOT_TIME_PATTERN }).first()
    await expect(slotButton).toBeVisible()
    await slotButton.click()

    await expect(page.getByText(/^Знакомство — /)).toBeVisible()
    await expect(page.getByText(/^Тема разговора: Знакомство$/)).toBeVisible()

    await page.locator('#booking-guest-name').fill(GUEST_NAME)
    await page.locator('#booking-guest-email').fill(GUEST_EMAIL)
    await page.getByRole('button', { name: 'Забронировать', exact: true }).click()

    const response = await bookingResponse
    expect(response.status()).toBe(201)
    booked = (await response.json()) as BookedSlot

    await expect(page.getByRole('heading', { name: 'Встреча забронирована' })).toBeVisible()
    const bookedTime = `${booked.start.slice(11, 16)}–${booked.end.slice(11, 16)}`
    await expect(page.getByText(`, ${bookedTime}`).last()).toBeVisible()
    await expect(page.getByText(`Мы отправим подтверждение на ${GUEST_EMAIL}.`)).toBeVisible()
  })

  test('владелец видит забронированную встречу на /events', async ({ page }) => {
    await page.goto('/events')

    const card = page.getByRole('article').filter({ hasText: GUEST_NAME })
    await expect(card).toBeVisible()
    await expect(card).toContainText(GUEST_EMAIL)
    const bookedTime = `${booked?.start.slice(11, 16)} – ${booked?.end.slice(11, 16)}`
    await expect(card).toContainText(bookedTime)
  })

  test('занятый слот больше не предлагается, повторная бронь отклоняется', async ({
    request,
  }) => {
    expect(booked).toBeDefined()
    const { eventTypeId, start, end } = booked!

    const availabilityResponse = await request.get(`/api/event-types/${eventTypeId}/availability`)
    expect(availabilityResponse.ok()).toBeTruthy()
    const slots = (await availabilityResponse.json()) as { start: string; end: string }[]
    const stillOffered = slots.some((slot) => slot.start === start && slot.end === end)
    expect(stillOffered).toBe(false)

    const repeatResponse = await request.post(`/api/event-types/${eventTypeId}/bookings`, {
      data: { guestName: 'Пётр Петров', guestEmail: 'petr@example.com', start, end },
    })
    expect(repeatResponse.status()).toBe(409)
  })
})
