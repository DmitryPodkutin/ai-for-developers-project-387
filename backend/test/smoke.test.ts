import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

describe("smoke", () => {
  it("приложение поднимается и отвечает на /api/health", async () => {
    const app = buildApp();
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok" });
    await app.close();
  });
});
