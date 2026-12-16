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

function buildTestApp() {
  return buildApp({ now: () => NOW });
}

async function book(
  app: ReturnType<typeof buildTestApp>,
  eventTypeId: string,
  body: Record<string, unknown>,
) {
  return app.inject({
    method: "POST",
    url: `/api/event-types/${eventTypeId}/bookings`,
    payload: body,
  });
}

describe("POST /api/event-types/:id/bookings", () => {
  it("создаёт Встречу из валидного Бронирования", async () => {
    const app = buildTestApp();
    const res = await book(app, "consultation", {
      ...GUEST,
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:30:00+03:00",
    });

    expect(res.statusCode).toBe(201);
    const meeting = res.json();
    expect(meeting.eventTypeId).toBe("consultation");
    expect(meeting.guestName).toBe("Мария Иванова");
    expect(meeting.guestEmail).toBe("maria@example.com");
    expect(meeting.start).toBe("2026-12-14T10:00:00+03:00");
    expect(meeting.end).toBe("2026-12-14T10:30:00+03:00");
    expect(typeof meeting.id).toBe("string");
    expect(meeting.id).not.toBe("");
    await assertResponseMatchesContract({
      method: "post",
      path: "/api/event-types/{id}/bookings",
      status: 201,
      body: meeting,
    });
    await app.close();
  });

  it("отклоняет повторное бронирование того же слота с 409", async () => {
    const app = buildTestApp();
    const slot = {
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:30:00+03:00",
    };
    await book(app, "consultation", { ...GUEST, ...slot });
    const res = await book(app, "consultation", {
      guestName: "Пётр Сидоров",
      guestEmail: "petr@example.com",
      ...slot,
    });

    expect(res.statusCode).toBe(409);
    const body = res.json();
    expect(body.message).toContain("уже занято");
    await assertResponseMatchesContract({
      method: "post",
      path: "/api/event-types/{id}/bookings",
      status: 409,
      body,
    });
    await app.close();
  });

  it("отклоняет частичное пересечение с Встречей другого типа", async () => {
    const app = buildTestApp();
    // deep-dive: 60 минут, 10:00–11:00
    await book(app, "deep-dive", {
      ...GUEST,
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T11:00:00+03:00",
    });
    // consultation: 30 минут, 10:30–11:00 — пересекается
    const res = await book(app, "consultation", {
      ...GUEST,
      start: "2026-12-14T10:30:00+03:00",
      end: "2026-12-14T11:00:00+03:00",
    });

    expect(res.statusCode).toBe(409);
    await app.close();
  });

  it("занятый, но сеточный слот отклоняется с 409, а не с 400 «вне окна»", async () => {
    const app = buildTestApp();
    // deep-dive: 60 минут, 10:00–11:00
    await book(app, "deep-dive", {
      ...GUEST,
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T11:00:00+03:00",
    });
    // deep-dive: 60 минут, 10:30–11:30 — сетка и длительность корректны, время занято
    const res = await book(app, "deep-dive", {
      ...GUEST,
      start: "2026-12-14T10:30:00+03:00",
      end: "2026-12-14T11:30:00+03:00",
    });

    expect(res.statusCode).toBe(409);
    const body = res.json();
    expect(body.message).toContain("уже занято");
    await app.close();
  });

  it("допускает стыковку «конец = начало» двух Встреч", async () => {
    const app = buildTestApp();
    const first = await book(app, "deep-dive", {
      ...GUEST,
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T11:00:00+03:00",
    });
    const second = await book(app, "consultation", {
      guestName: "Пётр Сидоров",
      guestEmail: "petr@example.com",
      start: "2026-12-14T11:00:00+03:00",
      end: "2026-12-14T11:30:00+03:00",
    });

    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    await app.close();
  });

  it("при одновременных запросах на один слот бронируется только один", async () => {
    const app = buildTestApp();
    const slot = {
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:30:00+03:00",
    };
    const results = await Promise.all([
      book(app, "consultation", { guestName: "Первый", guestEmail: "first@example.com", ...slot }),
      book(app, "consultation", { guestName: "Второй", guestEmail: "second@example.com", ...slot }),
    ]);

    const statuses = results.map((res) => res.statusCode).sort();
    expect(statuses).toEqual([201, 409]);
    await app.close();
  });

  it("убирает забронированный слот из доступности", async () => {
    const app = buildTestApp();
    await book(app, "consultation", {
      ...GUEST,
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:30:00+03:00",
    });
    const res = await app.inject({
      method: "GET",
      url: "/api/event-types/consultation/availability",
    });
    const slots = res.json();
    const starts = slots.map((slot: { start: string }) => slot.start);
    expect(starts).not.toContain("2026-12-14T10:00:00+03:00");
    // стык слева и справа остаётся свободным
    expect(starts).toContain("2026-12-14T09:30:00+03:00");
    expect(starts).toContain("2026-12-14T10:30:00+03:00");
    await app.close();
  });

  it("убирает пересекающиеся слоты других типов из доступности", async () => {
    const app = buildTestApp();
    await book(app, "deep-dive", {
      ...GUEST,
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T11:00:00+03:00",
    });
    const res = await app.inject({
      method: "GET",
      url: "/api/event-types/consultation/availability",
    });
    const starts = res.json().map((slot: { start: string }) => slot.start);
    // пересекающиеся старты исчезли; 09:30–10:00 только стыкуется — остаётся свободным
    expect(starts).toContain("2026-12-14T09:30:00+03:00");
    expect(starts).not.toContain("2026-12-14T10:00:00+03:00");
    expect(starts).not.toContain("2026-12-14T10:30:00+03:00");
    expect(starts).toContain("2026-12-14T11:00:00+03:00");
    await app.close();
  });

  it("отклоняет пустое имя и некорректный email с 400", async () => {
    const app = buildTestApp();
    const noName = await book(app, "consultation", {
      guestName: "  ",
      guestEmail: "maria@example.com",
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:30:00+03:00",
    });
    const badEmail = await book(app, "consultation", {
      guestName: "Мария",
      guestEmail: "не-email",
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:30:00+03:00",
    });

    expect(noName.statusCode).toBe(400);
    expect(noName.json().message).toContain("Имя");
    expect(badEmail.statusCode).toBe(400);
    expect(badEmail.json().message).toContain("Email");
    await assertResponseMatchesContract({
      method: "post",
      path: "/api/event-types/{id}/bookings",
      status: 400,
      body: noName.json(),
    });
    await app.close();
  });

  it("отклоняет слот вне рабочих часов с 400", async () => {
    const app = buildTestApp();
    const res = await book(app, "consultation", {
      ...GUEST,
      start: "2026-12-14T08:00:00+03:00",
      end: "2026-12-14T08:30:00+03:00",
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().message).toContain("рабочих часов");
    await app.close();
  });

  it("отклоняет слот вне окна записи с 400", async () => {
    const app = buildTestApp();
    const res = await book(app, "consultation", {
      ...GUEST,
      start: "2026-12-13T10:00:00+03:00",
      end: "2026-12-13T10:30:00+03:00",
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().message).toContain("окна записи");
    await app.close();
  });

  it("отклоняет длительность, не равную длительности типа встречи, с 400", async () => {
    const app = buildTestApp();
    const res = await book(app, "consultation", {
      ...GUEST,
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T11:00:00+03:00",
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().message).toContain("Длительность");
    await app.close();
  });

  it("возвращает 404 для неизвестного типа встречи", async () => {
    const app = buildTestApp();
    const res = await book(app, "no-such-id", {
      ...GUEST,
      start: "2026-12-14T10:00:00+03:00",
      end: "2026-12-14T10:30:00+03:00",
    });

    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.message).toContain("не найден");
    await assertResponseMatchesContract({
      method: "post",
      path: "/api/event-types/{id}/bookings",
      status: 404,
      body,
    });
    await app.close();
  });
});
