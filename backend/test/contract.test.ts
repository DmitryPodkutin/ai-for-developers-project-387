import { describe, it } from "vitest";
import { buildApp } from "../src/app.js";
import { assertApiErrorBody, assertResponseMatchesContract } from "./support/contract.js";

const VALID_EVENT_TYPE_INPUT = {
  title: "Экспресс-созвон",
  description: "Быстрое обсуждение одного вопроса.",
  durationMinutes: 10,
};

describe("соответствие контракту: /api/event-types", () => {
  it("GET /api/health отвечает по схеме контракта", async () => {
    const app = buildApp();
    const res = await app.inject({ method: "GET", url: "/api/health" });

    await assertResponseMatchesContract({
      method: "get",
      path: "/api/health",
      status: res.statusCode,
      body: res.json(),
    });
    await app.close();
  });

  it("GET возвращает список типов встреч по схеме контракта", async () => {
    const app = buildApp();
    const res = await app.inject({ method: "GET", url: "/api/event-types" });

    await assertResponseMatchesContract({
      method: "get",
      path: "/api/event-types",
      status: res.statusCode,
      body: res.json(),
    });
    await app.close();
  });

  it("POST возвращает созданный тип встречи по схеме контракта", async () => {
    const app = buildApp();
    const res = await app.inject({ method: "POST", url: "/api/event-types", payload: VALID_EVENT_TYPE_INPUT });

    await assertResponseMatchesContract({
      method: "post",
      path: "/api/event-types",
      status: res.statusCode,
      body: res.json(),
    });
    await app.close();
  });

  it("PUT возвращает изменённый тип встречи по схеме контракта", async () => {
    const app = buildApp();
    const created = await app.inject({ method: "POST", url: "/api/event-types", payload: VALID_EVENT_TYPE_INPUT });
    const { id } = created.json();

    const res = await app.inject({
      method: "PUT",
      url: `/api/event-types/${id}`,
      payload: { title: "Готовый формат", description: "новое", durationMinutes: 45 },
    });

    await assertResponseMatchesContract({
      method: "put",
      path: "/api/event-types/{id}",
      status: res.statusCode,
      body: res.json(),
    });
    await app.close();
  });

  it("DELETE возвращает объявленный в контракте статус без тела", async () => {
    const app = buildApp();
    const created = await app.inject({ method: "POST", url: "/api/event-types", payload: VALID_EVENT_TYPE_INPUT });
    const { id } = created.json();

    const res = await app.inject({ method: "DELETE", url: `/api/event-types/${id}` });

    await assertResponseMatchesContract({
      method: "delete",
      path: "/api/event-types/{id}",
      status: res.statusCode,
    });
    await app.close();
  });

  it("тело ошибки невалидного создания соответствует схеме ApiError", async () => {
    const app = buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/event-types",
      payload: { title: "", description: "описание", durationMinutes: 15 },
    });

    await assertApiErrorBody(res.json());
    await app.close();
  });

  it("тело ошибки изменения несуществующего типа соответствует схеме ApiError", async () => {
    const app = buildApp();
    const res = await app.inject({
      method: "PUT",
      url: "/api/event-types/no-such-id",
      payload: { title: "Нет такого", description: "—", durationMinutes: 15 },
    });

    await assertApiErrorBody(res.json());
    await app.close();
  });

  it("тело ошибки удаления несуществующего типа соответствует схеме ApiError", async () => {
    const app = buildApp();
    const res = await app.inject({ method: "DELETE", url: "/api/event-types/no-such-id" });

    await assertApiErrorBody(res.json());
    await app.close();
  });
});
