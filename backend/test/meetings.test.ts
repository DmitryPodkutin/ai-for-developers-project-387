import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { assertResponseMatchesContract } from "./support/contract.js";

/**
 * «Сегодня» зафиксировано, чтобы тесты не зависели от реальной даты.
 * 2026-12-13 Europe/Moscow (UTC+3): 2026-12-13T12:00:00+03:00.
 */
const NOW = new Date("2026-12-13T12:00:00+03:00");

function buildTestApp() {
  return buildApp({ now: () => NOW });
}

async function book(
  app: ReturnType<typeof buildTestApp>,
  eventTypeId: string,
  body: Record<string, unknown>,
) {
  const res = await app.inject({
    method: "POST",
    url: `/api/event-types/${eventTypeId}/bookings`,
    payload: body,
  });
  if (res.statusCode !== 201) {
    throw new Error(`Бронирование не удалось: ${res.statusCode} ${res.body}`);
  }
  return res;
}

describe("GET /api/meetings", () => {
  it("возвращает пустой список, когда Встреч нет", async () => {
    const app = buildTestApp();
    const res = await app.inject({ method: "GET", url: "/api/meetings" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([]);
    await assertResponseMatchesContract({
      method: "get",
      path: "/api/meetings",
      status: res.statusCode,
      body: res.json(),
    });
    await app.close();
  });

  it("возвращает предстоящие Встречи всех типов с информацией о типе и госте", async () => {
    const app = buildTestApp();
    await book(app, "intro-call", {
      guestName: "Мария Иванова",
      guestEmail: "maria@example.com",
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:15:00+03:00",
    });
    await book(app, "consultation", {
      guestName: "Пётр Сидоров",
      guestEmail: "petr@example.com",
      start: "2026-12-15T09:30:00+03:00",
      end: "2026-12-15T10:00:00+03:00",
    });

    const res = await app.inject({ method: "GET", url: "/api/meetings" });

    expect(res.statusCode).toBe(200);
    const meetings = res.json();
    expect(meetings).toHaveLength(2);

    const intro = meetings.find((meeting: Record<string, unknown>) => meeting.eventTypeId === "intro-call");
    expect(intro).toMatchObject({
      guestName: "Мария Иванова",
      guestEmail: "maria@example.com",
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:15:00+03:00",
      eventTypeId: "intro-call",
    });
    expect(intro.eventTypeTitle).toBe("Знакомство");
    expect(intro.eventTypeDurationMinutes).toBe(15);

    const consultation = meetings.find(
      (meeting: Record<string, unknown>) => meeting.eventTypeId === "consultation",
    );
    expect(consultation.eventTypeTitle).toBe("Консультация");
    expect(consultation.eventTypeDurationMinutes).toBe(30);

    await assertResponseMatchesContract({
      method: "get",
      path: "/api/meetings",
      status: res.statusCode,
      body: meetings,
    });
    await app.close();
  });

  it("не возвращает Встречи, которые закончились к текущему моменту", async () => {
    // Бронирование принимает только будущее, поэтому прошедшую Встречу
    // получаем сдвигом «сейчас» вперёд после создания.
    const clock = { now: new Date("2026-12-13T12:00:00+03:00") };
    const app = buildApp({ now: () => clock.now });
    await book(app, "consultation", {
      guestName: "Мария Иванова",
      guestEmail: "maria@example.com",
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:30:00+03:00",
    });
    clock.now = new Date("2026-12-14T10:30:00+03:00");

    const res = await app.inject({ method: "GET", url: "/api/meetings" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([]);
    await app.close();
  });

  it("сортирует предстоящие Встречи по возрастанию начала", async () => {
    const app = buildTestApp();
    await book(app, "deep-dive", {
      guestName: "Пётр Сидоров",
      guestEmail: "petr@example.com",
      start: "2026-12-20T09:00:00+03:00",
      end: "2026-12-20T10:00:00+03:00",
    });
    await book(app, "intro-call", {
      guestName: "Мария Иванова",
      guestEmail: "maria@example.com",
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:15:00+03:00",
    });
    await book(app, "consultation", {
      guestName: "Ольга Петрова",
      guestEmail: "olga@example.com",
      start: "2026-12-16T09:30:00+03:00",
      end: "2026-12-16T10:00:00+03:00",
    });

    const res = await app.inject({ method: "GET", url: "/api/meetings" });

    expect(res.statusCode).toBe(200);
    const starts = res.json().map((meeting: Record<string, unknown>) => meeting.start);
    expect(starts).toEqual([
      "2026-12-14T10:00:00+03:00",
      "2026-12-16T09:30:00+03:00",
      "2026-12-20T09:00:00+03:00",
    ]);
    await app.close();
  });

  it("включает Встречу, которая ещё идёт (конец в будущем)", async () => {
    // Встреча началась до «сейчас», но ещё не закончилась.
    const clock = { now: new Date("2026-12-13T12:00:00+03:00") };
    const app = buildApp({ now: () => clock.now });
    await book(app, "consultation", {
      guestName: "Мария Иванова",
      guestEmail: "maria@example.com",
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:30:00+03:00",
    });
    clock.now = new Date("2026-12-14T10:10:00+03:00");

    const res = await app.inject({ method: "GET", url: "/api/meetings" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toHaveLength(1);
    await app.close();
  });
});
