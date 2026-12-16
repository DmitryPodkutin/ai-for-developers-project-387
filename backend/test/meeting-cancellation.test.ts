import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { assertResponseMatchesContract } from "./support/contract.js";

/**
 * «Сегодня» зафиксировано, чтобы тесты не зависели от реальной даты.
 * 2026-12-13 Europe/Moscow (UTC+3): 2026-12-13T12:00:00+03:00.
 */
const NOW = new Date("2026-12-13T12:00:00+03:00");

const GUEST = {
  guestName: "Мария Иванова",
  guestEmail: "maria@example.com",
};

const SLOT = {
  start: "2026-12-14T10:00:00+03:00",
  end: "2026-12-14T10:30:00+03:00",
};

function buildTestApp() {
  return buildApp({ now: () => NOW });
}

interface BookedMeeting {
  id: string;
  secretId: string;
  eventTypeId: string;
  guestName: string;
  guestEmail: string;
  start: string;
  end: string;
  status: string;
}

async function bookSlot(app: ReturnType<typeof buildTestApp>): Promise<BookedMeeting> {
  const res = await app.inject({
    method: "POST",
    url: "/api/event-types/consultation/bookings",
    payload: { ...GUEST, ...SLOT },
  });
  if (res.statusCode !== 201) {
    throw new Error(`Бронирование не удалось: ${res.statusCode} ${res.body}`);
  }
  return res.json() as BookedMeeting;
}

async function viewMeeting(app: ReturnType<typeof buildTestApp>, secretId: string) {
  return app.inject({ method: "GET", url: `/api/meetings/${secretId}` });
}

async function cancelMeeting(app: ReturnType<typeof buildTestApp>, secretId: string) {
  return app.inject({ method: "POST", url: `/api/meetings/${secretId}/cancellation` });
}

describe("GET /api/meetings/:secretId", () => {
  it("возвращает данные Встречи по секретному идентификатору", async () => {
    const app = buildTestApp();
    const booked = await bookSlot(app);

    const res = await viewMeeting(app, booked.secretId);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      id: booked.id,
      guestName: GUEST.guestName,
      guestEmail: GUEST.guestEmail,
      start: SLOT.start,
      end: SLOT.end,
      status: "active",
      eventTypeTitle: "Консультация",
      eventTypeDurationMinutes: 30,
    });
    await assertResponseMatchesContract({
      method: "get",
      path: "/api/meetings/{secretId}",
      status: res.statusCode,
      body: res.json(),
    });
    await app.close();
  });

  it("отвечает 404 по несуществующему идентификатору", async () => {
    const app = buildTestApp();

    const res = await viewMeeting(app, "no-such-secret");

    expect(res.statusCode).toBe(404);
    expect(res.json().message).toContain("не найдена");
    await assertResponseMatchesContract({
      method: "get",
      path: "/api/meetings/{secretId}",
      status: res.statusCode,
      body: res.json(),
    });
    await app.close();
  });

  it("не раскрывает секретный идентификатор в списке предстоящих Встреч", async () => {
    const app = buildTestApp();
    await bookSlot(app);

    const res = await app.inject({ method: "GET", url: "/api/meetings" });

    expect(res.statusCode).toBe(200);
    for (const meeting of res.json()) {
      expect(meeting.secretId).toBeUndefined();
    }
    await app.close();
  });
});

describe("POST /api/meetings/:secretId/cancellation", () => {
  it("отменяет Встречу и освобождает Слот", async () => {
    const app = buildTestApp();
    const booked = await bookSlot(app);

    const res = await cancelMeeting(app, booked.secretId);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ id: booked.id, status: "cancelled" });
    await assertResponseMatchesContract({
      method: "post",
      path: "/api/meetings/{secretId}/cancellation",
      status: res.statusCode,
      body: res.json(),
    });

    // Слот снова доступен в календаре доступности
    const availability = await app.inject({
      method: "GET",
      url: "/api/event-types/consultation/availability",
    });
    const slots = availability.json() as { start: string; end: string }[];
    expect(slots.some((slot) => slot.start === SLOT.start && slot.end === SLOT.end)).toBe(true);

    // На освобождённый Слот можно записаться снова
    const rebook = await app.inject({
      method: "POST",
      url: "/api/event-types/consultation/bookings",
      payload: {
        guestName: "Пётр Сидоров",
        guestEmail: "petr@example.com",
        ...SLOT,
      },
    });
    expect(rebook.statusCode).toBe(201);
    await app.close();
  });

  it("убирает Отменённую Встречу из предстоящих событий Владельца", async () => {
    const app = buildTestApp();
    const booked = await bookSlot(app);
    await cancelMeeting(app, booked.secretId);

    const res = await app.inject({ method: "GET", url: "/api/meetings" });

    expect(res.statusCode).toBe(200);
    expect(res.json().some((meeting: { id: string }) => meeting.id === booked.id)).toBe(false);
    await app.close();
  });

  it("Отменённая Встреча не удаляется: доступна по Ссылке со статусом", async () => {
    const app = buildTestApp();
    const booked = await bookSlot(app);
    await cancelMeeting(app, booked.secretId);

    const res = await viewMeeting(app, booked.secretId);

    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe("cancelled");
    await app.close();
  });

  it("отклоняет отмену по несуществующему идентификатору с 404", async () => {
    const app = buildTestApp();

    const res = await cancelMeeting(app, "no-such-secret");

    expect(res.statusCode).toBe(404);
    await assertResponseMatchesContract({
      method: "post",
      path: "/api/meetings/{secretId}/cancellation",
      status: res.statusCode,
      body: res.json(),
    });
    await app.close();
  });

  it("отклоняет повторную отмену уже отменённой Встречи", async () => {
    const app = buildTestApp();
    const booked = await bookSlot(app);
    await cancelMeeting(app, booked.secretId);

    const res = await cancelMeeting(app, booked.secretId);

    expect(res.statusCode).toBe(409);
    expect(res.json().message).toContain("уже отменена");
    await assertResponseMatchesContract({
      method: "post",
      path: "/api/meetings/{secretId}/cancellation",
      status: res.statusCode,
      body: res.json(),
    });
    await app.close();
  });

  it("отклоняет отмену после начала Встречи", async () => {
    // Бронирование принимает только будущее, поэтому «уже началось»
    // получаем сдвигом «сейчас» вперёд после создания.
    const clock = { now: new Date("2026-12-13T12:00:00+03:00") };
    const app = buildApp({ now: () => clock.now });
    const booked = await bookSlot(app);
    clock.now = new Date("2026-12-14T10:00:00+03:00");

    const res = await cancelMeeting(app, booked.secretId);

    expect(res.statusCode).toBe(409);
    expect(res.json().message).toContain("уже началась");
    await assertResponseMatchesContract({
      method: "post",
      path: "/api/meetings/{secretId}/cancellation",
      status: res.statusCode,
      body: res.json(),
    });

    // Встреча осталась активной и в предстоящих событиях
    const upcoming = await app.inject({ method: "GET", url: "/api/meetings" });
    expect(upcoming.json().some((meeting: { id: string }) => meeting.id === booked.id)).toBe(true);
    await app.close();
  });
});
