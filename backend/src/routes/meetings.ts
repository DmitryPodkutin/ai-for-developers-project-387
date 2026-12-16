import type { FastifyInstance } from "fastify";
import type { ClockOptions } from "../clock.js";
import type { EventTypeStore } from "./event-types.js";
import type { BookingStore, Meeting } from "./bookings.js";

/**
 * Предстоящая Встреча в списке Владельца: Встреча
 * с информацией о Типе встречи.
 */
export interface UpcomingMeeting extends Meeting {
  eventTypeTitle: string;
  eventTypeDurationMinutes: number;
}

/**
 * Оставляет только Встречи, которые ещё не закончились
 * (конец в будущем от текущего момента Europe/Moscow),
 * и сортирует по возрастанию начала.
 */
function upcomingMeetings(meetings: Meeting[], now: () => Date): Meeting[] {
  const nowMs = now().getTime();
  return meetings
    .filter((meeting) => new Date(meeting.end).getTime() > nowMs)
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}

export function registerMeetingsRoutes(
  app: FastifyInstance,
  eventTypes: EventTypeStore,
  bookings: BookingStore,
  options: ClockOptions = {},
) {
  app.get("/api/meetings", () => {
    const now = options.now ?? ((): Date => new Date());
    return upcomingMeetings(bookings.list(), now).map((meeting) => {
      const eventType = eventTypes.find(meeting.eventTypeId);
      const upcoming: UpcomingMeeting = {
        ...meeting,
        eventTypeTitle: eventType?.title ?? "Удалённый тип встречи",
        eventTypeDurationMinutes: eventType?.durationMinutes ?? 0,
      };
      return upcoming;
    });
  });
}
