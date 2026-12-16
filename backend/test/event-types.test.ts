import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

describe("GET /api/event-types", () => {
  it("отдаёт список типов встреч по контракту TypeSpec", async () => {
    const app = buildApp();
    const res = await app.inject({ method: "GET", url: "/api/event-types" });

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toMatch(/^application\/json/);

    const eventTypes = res.json();
    expect(Array.isArray(eventTypes)).toBe(true);
    expect(eventTypes.length).toBeGreaterThan(0);
    for (const eventType of eventTypes) {
      expect(eventType).toMatchObject({
        id: expect.any(String),
        title: expect.any(String),
        description: expect.any(String),
        durationMinutes: expect.any(Number),
      });
    }
    await app.close();
  });
});

describe("CRUD типов встреч", () => {
  it("создаёт тип встречи и отдаёт его с id", async () => {
    const app = buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/event-types",
      payload: {
        title: "Экспресс-созвон",
        description: "Быстрое обсуждение одного вопроса.",
        durationMinutes: 10,
      },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({
      id: expect.any(String),
      title: "Экспресс-созвон",
      description: "Быстрое обсуждение одного вопроса.",
      durationMinutes: 10,
    });

    const list = await app.inject({ method: "GET", url: "/api/event-types" });
    expect(list.json()).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: "Экспресс-созвон" })]),
    );
    await app.close();
  });

  it("изменяет тип встречи без пересоздания", async () => {
    const app = buildApp();
    const created = await app.inject({
      method: "POST",
      url: "/api/event-types",
      payload: { title: "Черновик", description: "старое", durationMinutes: 20 },
    });
    const { id } = created.json();

    const res = await app.inject({
      method: "PUT",
      url: `/api/event-types/${id}`,
      payload: { title: "Готовый формат", description: "новое", durationMinutes: 45 },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      id,
      title: "Готовый формат",
      description: "новое",
      durationMinutes: 45,
    });
    await app.close();
  });

  it("удаляет тип встречи", async () => {
    const app = buildApp();
    const created = await app.inject({
      method: "POST",
      url: "/api/event-types",
      payload: { title: "Одноразовый", description: "удалить", durationMinutes: 5 },
    });
    const { id } = created.json();

    const res = await app.inject({ method: "DELETE", url: `/api/event-types/${id}` });
    expect(res.statusCode).toBe(204);

    const list = await app.inject({ method: "GET", url: "/api/event-types" });
    expect(list.json().some((eventType: { id: string }) => eventType.id === id)).toBe(false);
    await app.close();
  });

  it("возвращает 404 при изменении несуществующего типа встречи", async () => {
    const app = buildApp();
    const res = await app.inject({
      method: "PUT",
      url: "/api/event-types/no-such-id",
      payload: { title: "Нет такого", description: "—", durationMinutes: 15 },
    });

    expect(res.statusCode).toBe(404);
    expect(res.json().message).toContain("не найден");
    await app.close();
  });

  it("возвращает 404 при удалении несуществующего типа встречи", async () => {
    const app = buildApp();
    const res = await app.inject({ method: "DELETE", url: "/api/event-types/no-such-id" });

    expect(res.statusCode).toBe(404);
    expect(res.json().message).toContain("не найден");
    await app.close();
  });

  it.each([
    [
      "пустое название",
      { title: "", description: "описание", durationMinutes: 15 },
      "Название",
    ],
    [
      "отсутствует название",
      { description: "описание", durationMinutes: 15 },
      "Название",
    ],
    [
      "отсутствует описание",
      { title: "Название", durationMinutes: 15 },
      "Описание",
    ],
    [
      "нулевая длительность",
      { title: "Название", description: "описание", durationMinutes: 0 },
      "Длительность",
    ],
    [
      "отрицательная длительность",
      { title: "Название", description: "описание", durationMinutes: -5 },
      "Длительность",
    ],
    [
      "дробная длительность",
      { title: "Название", description: "описание", durationMinutes: 10.5 },
      "Длительность",
    ],
    [
      "отсутствует длительность",
      { title: "Название", description: "описание" },
      "Длительность",
    ],
  ])("отклоняет создание типа встречи: %s", async (_name, payload, expectedField) => {
    const app = buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/event-types",
      payload,
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().message).toContain(expectedField);
    await app.close();
  });

  it("отклоняет изменение типа встречи с невалидными данными", async () => {
    const app = buildApp();
    const created = await app.inject({
      method: "POST",
      url: "/api/event-types",
      payload: { title: "Валидный", description: "описание", durationMinutes: 15 },
    });
    const { id } = created.json();

    const res = await app.inject({
      method: "PUT",
      url: `/api/event-types/${id}`,
      payload: { title: "  ", description: "описание", durationMinutes: 15 },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().message).toContain("Название");
    await app.close();
  });
});
