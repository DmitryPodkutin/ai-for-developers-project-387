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
 * Страница Встречи для Гостя: данные по Ссылке на Встречу
 * с информацией о Типе встречи.
 */
export interface MeetingView extends Meeting {
  eventTypeTitle: string;
  eventTypeDurationMinutes: number;
}

/**
 * Оставляет только активные Встречи, которые ещё не закончились
 * (конец в будущем от текущего момента Europe/Moscow),
 * и сортирует по возрастанию начала. Отменённые Встречи
 * в предстоящих событиях Владельца не показываются.
 */
function upcomingMeetings(meetings: Meeting[], now: () => Date): Meeting[] {
  const nowMs = now().getTime();
  return meetings
    .filter((meeting) => meeting.status === "active" && new Date(meeting.end).getTime() > nowMs)
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}

/**
 * Публичные поля Встречи для списка предстоящих событий Владельца:
 * без секретного идентификатора и статуса.
 */
export interface PublicMeeting {
  id: string;
  eventTypeId: string;
  guestName: string;
  guestEmail: string;
  start: string;
  end: string;
}

/**
 * Добавляет к Встрече информацию о Типе встречи.
 */
function withEventType<T extends { eventTypeId: string }>(
  meeting: T,
  eventTypes: EventTypeStore,
): T & { eventTypeTitle: string; eventTypeDurationMinutes: number } {
  const eventType = eventTypes.find(meeting.eventTypeId);
  return {
    ...meeting,
    eventTypeTitle: eventType?.title ?? "Удалённый тип встречи",
    eventTypeDurationMinutes: eventType?.durationMinutes ?? 0,
  };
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
      // Секретный идентификатор и статус не раскрываются Владельцу:
      // по списку предстоящих нельзя найти Ссылку на Встречу.
      const { secretId: _secretId, status: _status, ...publicFields } = meeting;
      return withEventType(publicFields, eventTypes);
    });
  });

  /**
   * Страница Встречи по Ссылке на Встречу: гость находит свою Встречу
   * по секретному идентификатору. Неверный или чужой идентификатор — 404,
   * без подсказок о существовании Встречи.
   */
  app.get("/api/meetings/:secretId", async (request, reply) => {
    const { secretId } = request.params as { secretId: string };
    const meeting = bookings.findBySecretId(secretId);
    if (meeting === undefined) {
      return reply.status(404).send({ message: "Встреча не найдена. Проверьте ссылку." });
    }
    return withEventType(meeting, eventTypes);
  });

  /**
   * Отмена Встречи: действие Гостя по Ссылке на Встречу.
   * Возможна только до начала Встречи; повторная отмена отклоняется.
   * Встреча не удаляется — получает статус «отменена», Слот освобождается.
   */
  app.post("/api/meetings/:secretId/cancellation", async (request, reply) => {
    const { secretId } = request.params as { secretId: string };
    const meeting = bookings.findBySecretId(secretId);
    if (meeting === undefined) {
      return reply.status(404).send({ message: "Встреча не найдена. Проверьте ссылку." });
    }
    if (meeting.status === "cancelled") {
      return reply.status(409).send({ message: "Встреча уже отменена" });
    }
    const now = options.now ?? ((): Date => new Date());
    if (new Date(meeting.start).getTime() <= now().getTime()) {
      return reply.status(409).send({ message: "Встреча уже началась — отменить её нельзя" });
    }
    const cancelled = bookings.cancel(secretId);
    return withEventType(cancelled!, eventTypes);
  });
}
