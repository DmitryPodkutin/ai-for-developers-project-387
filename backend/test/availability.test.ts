import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

/**
 * «Сегодня» зафиксировано, чтобы тесты не зависели от реальной даты.
 * 2026-12-13 Europe/Moscow (UTC+3): 2026-12-13T12:00:00+03:00.
 */
const NOW = new Date("2026-12-13T12:00:00+03:00");

function buildTestApp() {
  return buildApp({ now: () => NOW });
}

describe("GET /api/event-types/:id/availability", () => {
  it("отдаёт свободные слоты на окно 14 дней, начиная с завтрашнего дня", async () => {
    const app = buildTestApp();
    const res = await app.inject({
      method: "GET",
      url: "/api/event-types/deep-dive/availability",
    });

    expect(res.statusCode).toBe(200);
    const slots = res.json();
    expect(Array.isArray(slots)).toBe(true);

    const days = new Set(slots.map((slot: { start: string }) => slot.start.slice(0, 10)));
    expect(days.size).toBe(14);
    expect([...days][0]).toBe("2026-12-14");
    expect([...days][13]).toBe("2026-12-27");
    // сегодня в окне нет
    expect(days.has("2026-12-13")).toBe(false);
    await app.close();
  });

  it("держит слоты в рабочих часах 09:00–18:00 Europe/Moscow", async () => {
    const app = buildTestApp();
    const res = await app.inject({
      method: "GET",
      url: "/api/event-types/intro-call/availability",
    });
    const slots = res.json();

    for (const slot of slots) {
      expect(slot.start).toMatch(/T(09|1[0-7]):(00|30):00\+03:00$/);
      // Слот заканчивается не позже 18:00
      expect(new Date(slot.end).getTime()).toBeLessThanOrEqual(
        new Date(`${slot.start.slice(0, 10)}T18:00:00+03:00`).getTime(),
      );
    }
    await app.close();
  });

  it("начинает слоты с шагом 30 минут от 09:00", async () => {
    const app = buildTestApp();
    const res = await app.inject({
      method: "GET",
      url: "/api/event-types/intro-call/availability",
    });
    const slots = res.json();
    const firstDayStarts = slots
      .filter((slot: { start: string }) => slot.start.startsWith("2026-12-14"))
      .map((slot: { start: string }) => slot.start.slice(11, 16));

    expect(firstDayStarts).toEqual([
      "09:00",
      "09:30",
      "10:00",
      "10:30",
      "11:00",
      "11:30",
      "12:00",
      "12:30",
      "13:00",
      "13:30",
      "14:00",
      "14:30",
      "15:00",
      "15:30",
      "16:00",
      "16:30",
      "17:00",
      "17:30",
    ]);
    await app.close();
  });

  it("делает длительность слота равной длительности типа встречи", async () => {
    const app = buildTestApp();
    const res = await app.inject({
      method: "GET",
      url: "/api/event-types/consultation/availability",
    });
    const slots = res.json();

    for (const slot of slots) {
      const start = new Date(slot.start).getTime();
      const end = new Date(slot.end).getTime();
      expect(end - start).toBe(30 * 60 * 1000);
    }
    await app.close();
  });

  it("не даёт последнему старту закончиться после 18:00", async () => {
    const app = buildTestApp();
    const res = await app.inject({
      method: "GET",
      url: "/api/event-types/deep-dive/availability",
    });
    const slots = res.json();
    const lastStarts = slots.filter((slot: { start: string }) =>
      slot.start.startsWith("2026-12-14"),
    );

    // 60-минутный тип: последний старт 17:00, слот заканчивается в 18:00
    expect(lastStarts.at(-1)).toEqual({
      start: "2026-12-14T17:00:00+03:00",
      end: "2026-12-14T18:00:00+03:00",
    });
    await app.close();
  });

  it("возвращает 404 для неизвестного типа встречи", async () => {
    const app = buildTestApp();
    const res = await app.inject({
      method: "GET",
      url: "/api/event-types/no-such-id/availability",
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ message: "Тип встречи no-such-id не найден" });
    await app.close();
  });
});
