import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { EventTypeStore } from "./event-types.js";
import { computeAvailableSlots } from "../availability.js";
import { overlaps } from "../intervals.js";
import type { ClockOptions } from "../clock.js";

export type MeetingStatus = "active" | "cancelled";

/**
 * Встреча — результат Бронирования: забронированный интервал
 * времени под Тип встречи, на который записался Гость.
 * secretId — секретный идентификатор из Ссылки на Встречу,
 * status — активна Встреча или отменена.
 */
export interface Meeting {
  id: string;
  secretId: string;
  eventTypeId: string;
  guestName: string;
  guestEmail: string;
  start: string;
  end: string;
  status: MeetingStatus;
}

export interface BookingInput {
  guestName: string;
  guestEmail: string;
  start: string;
  end: string;
}

export interface BookingFailure {
  status: 400 | 409;
  message: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Валидация данных Бронирования: имя и email Гостя обязательны,
 * границы Слота — корректные даты.
 */
function validateBookingInput(body: unknown): string[] {
  const errors: string[] = [];

  if (typeof body !== "object" || body === null) {
    return ["Тело запроса должно быть объектом"];
  }

  const input = body as Record<string, unknown>;

  if (typeof input.guestName !== "string" || input.guestName.trim().length === 0) {
    errors.push("Имя гостя обязательно и не должно быть пустым");
  }

  if (typeof input.guestEmail !== "string" || !EMAIL_PATTERN.test(input.guestEmail)) {
    errors.push("Email гостя обязателен и должен быть корректным адресом");
  }

  const start = new Date(String(input.start));
  const end = new Date(String(input.end));
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    errors.push("Начало и конец слота должны быть датами в формате ISO 8601");
  }

  return errors;
}

/**
 * Хранилище бронирований в памяти процесса.
 * Создание атомарно: проверка конфликтов и запись сериализуются
 * через цепочку промисов, поэтому одновременные запросы на один слот
 * не проходят оба.
 */
export function createBookingStore() {
  const meetings: Meeting[] = [];
  let tail: Promise<void> = Promise.resolve();

  return {
    list(): Meeting[] {
      return meetings;
    },

    bookedIntervals(): { start: string; end: string }[] {
      return meetings
        .filter((meeting) => meeting.status === "active")
        .map((meeting) => ({ start: meeting.start, end: meeting.end }));
    },

    /**
     * Ищет Встречу по секретному идентификатору из Ссылки на Встречу.
     */
    findBySecretId(secretId: string): Meeting | undefined {
      return meetings.find((meeting) => meeting.secretId === secretId);
    },

    /**
     * Отменяет Встречу: меняет статус, не удаляя её,
     * чтобы Слот освободился, а история осталась.
     */
    cancel(secretId: string): Meeting | undefined {
      const meeting = this.findBySecretId(secretId);
      if (meeting === undefined) {
        return undefined;
      }
      meeting.status = "cancelled";
      return meeting;
    },

    /**
     * Проверяет, пересекается ли интервал с существующими Встречами
     * (включая Встречи других типов). Стыковка «конец = начало» допустима.
     * Отменённые Встречи не занимают время.
     */
    hasConflict(start: string, end: string): boolean {
      const startMs = new Date(start).getTime();
      const endMs = new Date(end).getTime();
      return meetings.some(
        (meeting) =>
          meeting.status === "active" &&
          overlaps(startMs, endMs, new Date(meeting.start).getTime(), new Date(meeting.end).getTime()),
      );
    },

    /**
     * Атомарно создаёт Бронирование. Внутри мьютекса повторно
     * проверяются конфликты, чтобы параллельные запросы не прошли оба.
     * validate возвращает отказ (400/409) или null, если Бронирование допустимо.
     */
    create(
      eventTypeId: string,
      input: BookingInput,
      validate: () => BookingFailure | null,
    ): Promise<Meeting | BookingFailure> {
      const run = tail.then(async () => {
        const failure =
          this.hasConflict(input.start, input.end)
            ? ({ status: 409, message: "Это время уже занято другой встречей. Выберите другой слот." } satisfies BookingFailure)
            : validate();
        if (failure !== null) {
          return failure;
        }

        const meeting: Meeting = {
          id: randomUUID(),
          secretId: randomUUID(),
          eventTypeId,
          status: "active",
          ...input,
        };
        meetings.push(meeting);
        return meeting;
      });
      // держим цепочку живой даже при отказе одного запроса
      tail = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  };
}

export type BookingStore = ReturnType<typeof createBookingStore>;

export function registerBookingsRoutes(
  app: FastifyInstance,
  eventTypes: EventTypeStore,
  bookings: BookingStore,
  options: ClockOptions = {},
) {
  app.post("/api/event-types/:id/bookings", async (request, reply) => {
    const { id } = request.params as { id: string };
    const eventType = eventTypes.find(id);
    if (eventType === undefined) {
      return reply.status(404).send({ message: `Тип встречи ${id} не найден` });
    }

    const errors = validateBookingInput(request.body);
    if (errors.length > 0) {
      return reply.status(400).send({ message: errors.join("; ") });
    }

    const input = request.body as BookingInput;

    const startMs = new Date(input.start).getTime();
    const endMs = new Date(input.end).getTime();
    if (endMs - startMs !== eventType.durationMinutes * 60_000) {
      return reply.status(400).send({
        message: `Длительность слота должна быть равна длительности типа встречи: ${eventType.durationMinutes} минут`,
      });
    }

    /**
     * Слот проверяется только против ПРАВИЛ доступности (окно записи,
     * рабочие часы, сетка стартов) — без учёта существующих Встреч.
     * Занятость проверяется отдельно конфликтом интервалов (409),
     * поэтому валидный, но занятый слот не превращается в 400 «вне окна».
     */
    const checkSlotAgainstRules = (): BookingFailure | null => {
      const slotsByRules = computeAvailableSlots(eventType.durationMinutes, {
        now: options.now,
      });
      const matchesSlot = slotsByRules.some(
        (slot) =>
          new Date(slot.start).getTime() === startMs && new Date(slot.end).getTime() === endMs,
      );
      if (matchesSlot) {
        return null;
      }
      const insideWorkingHours = slotsByRules.some(
        (slot) => new Date(slot.start).getTime() <= startMs && new Date(slot.end).getTime() >= endMs,
      );
      if (insideWorkingHours) {
        return {
          status: 400,
          message: "Слот должен начинаться на сетке свободного времени (шаг 30 минут от 09:00)",
        };
      }
      return {
        status: 400,
        message: "Слот вне окна записи или рабочих часов (09:00–18:00 Europe/Moscow, 14 дней с завтрашнего дня)",
      };
    };

    const result = await bookings.create(id, input, checkSlotAgainstRules);
    if ("id" in result) {
      return reply.status(201).send(result);
    }
    return reply.status(result.status).send({ message: result.message });
  });
}
