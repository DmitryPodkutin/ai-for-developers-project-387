import { describe, expect, it } from "vitest";
import { validateResponseAgainstContract } from "./support/contract.js";

/**
 * Негативные доказательства: проверка соответствия контракту
 * действительно ловит нарушения. Фикстуры изолированы —
 * реальные роуты здесь не участвуют, ломаются только примеры данных.
 */

const KNOWN_GOOD_EVENT_TYPE = {
  id: "intro-call",
  title: "Знакомство",
  description: "Короткий звонок.",
  durationMinutes: 15,
};

describe("валидатор контракта ловит нарушения", () => {
  it("помечает ответ с полем не того типа", async () => {
    const brokenBody = { ...KNOWN_GOOD_EVENT_TYPE, durationMinutes: "15" };

    const violations = await validateResponseAgainstContract({
      method: "get",
      path: "/api/event-types",
      status: 200,
      body: [brokenBody],
    });

    expect(violations.length).toBeGreaterThan(0);
  });

  it("помечает ответ с отсутствующим обязательным полем", async () => {
    const brokenBody = { id: "intro-call", durationMinutes: 15 };

    const violations = await validateResponseAgainstContract({
      method: "get",
      path: "/api/event-types",
      status: 200,
      body: [brokenBody],
    });

    expect(violations.length).toBeGreaterThan(0);
  });

  it("помечает статус, не объявленный в контракте", async () => {
    const violations = await validateResponseAgainstContract({
      method: "get",
      path: "/api/event-types",
      status: 418,
      body: [KNOWN_GOOD_EVENT_TYPE],
    });

    expect(violations.length).toBeGreaterThan(0);
    expect(violations[0].message).toContain("418");
  });

  it("помечает эндпоинт, отсутствующий в контракте", async () => {
    const violations = await validateResponseAgainstContract({
      method: "get",
      path: "/api/no-such-endpoint",
      status: 200,
      body: {},
    });

    expect(violations.length).toBeGreaterThan(0);
    expect(violations[0].message).toContain("no-such-endpoint");
  });

  it("пропускает корректный ответ", async () => {
    const violations = await validateResponseAgainstContract({
      method: "get",
      path: "/api/event-types",
      status: 200,
      body: [KNOWN_GOOD_EVENT_TYPE],
    });

    expect(violations).toEqual([]);
  });
});
