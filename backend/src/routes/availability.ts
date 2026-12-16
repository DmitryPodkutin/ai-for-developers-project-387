import type { FastifyInstance } from "fastify";
import { computeAvailableSlots } from "../availability.js";
import type { ClockOptions } from "../clock.js";
import type { EventTypeStore } from "./event-types.js";
import type { BookingStore } from "./bookings.js";

export function registerAvailabilityRoutes(
  app: FastifyInstance,
  store: EventTypeStore,
  bookings: BookingStore,
  options: ClockOptions = {},
) {
  app.get("/api/event-types/:id/availability", async (request, reply) => {
    const { id } = request.params as { id: string };
    const eventType = store.find(id);
    if (eventType === undefined) {
      return reply.status(404).send({ message: `Тип встречи ${id} не найден` });
    }

    // Забронированные Встречи (всех типов) вычитаются из окна записи.
    return computeAvailableSlots(eventType.durationMinutes, {
      now: options.now,
      bookings: bookings.bookedIntervals(),
    });
  });
}
