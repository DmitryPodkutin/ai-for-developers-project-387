import { existsSync } from "node:fs";
import { resolve } from "node:path";
import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import { createEventTypeStore, registerEventTypesRoutes } from "./routes/event-types.js";
import { registerAvailabilityRoutes } from "./routes/availability.js";
import { createBookingStore, registerBookingsRoutes } from "./routes/bookings.js";
import { registerMeetingsRoutes } from "./routes/meetings.js";
import type { ClockOptions } from "./clock.js";

export function buildApp(options: ClockOptions = {}) {
  const app = Fastify({
    logger: true,
  });

  app.get("/api/health", async () => {
    return { status: "ok" };
  });

  const eventTypes = createEventTypeStore();
  const bookings = createBookingStore();
  registerEventTypesRoutes(app, eventTypes);
  registerAvailabilityRoutes(app, eventTypes, bookings, options);
  registerBookingsRoutes(app, eventTypes, bookings, options);
  registerMeetingsRoutes(app, eventTypes, bookings, options);

  // Прод-раздача собранного фронтенда (frontend/dist), если он есть рядом.
  // В dev-режиме папки нет — фронтенд запускается отдельно через Vite.
  const frontendDist = resolve(import.meta.dirname, "../../frontend/dist");
  if (existsSync(frontendDist)) {
    app.register(fastifyStatic, { root: frontendDist });
    app.setNotFoundHandler((request, reply) => {
      if (request.raw.url?.startsWith("/api")) {
        reply.code(404).send({ message: "Not Found" });
        return;
      }
      reply.sendFile("index.html");
    });
  }

  return app;
}
