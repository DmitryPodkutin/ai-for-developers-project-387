/**
 * Правила доступности Слотов «Календаря звонков».
 *
 * Окно записи: WINDOW_DAYS календарных дней, начиная с завтрашнего дня
 * от текущей даты Europe/Moscow.
 * Рабочие часы: 09:00–18:00 Europe/Moscow (UTC+3, без перехода на летнее время).
 * Шаг стартов: 30 минут, общий для всех типов встреч.
 * Длительность Слота равна длительности выбранного Типа встречи;
 * последний старт выбран так, чтобы Слот закончился к 18:00.
 */

import { overlaps } from "./intervals.js";

export interface Slot {
  start: string;
  end: string;
}

/**
 * Занятый интервал Встречи, который вычитается из доступных Слотов.
 * Формат — как у Слота: ISO 8601 с таймзоной.
 */
export interface BookedInterval {
  start: string;
  end: string;
}

const WINDOW_DAYS = 14;
const WORK_DAY_START_MINUTES = 9 * 60;
const WORK_DAY_END_MINUTES = 18 * 60;
const START_STEP_MINUTES = 30;
const MOSCOW_OFFSET_MINUTES = 3 * 60;

/**
 * Текущая дата Europe/Moscow в виде [год, месяц, день].
 */
function moscowToday(now: Date): [number, number, number] {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const [year, month, day] = parts.split("-").map(Number);
  return [year, month, day];
}

/**
 * Момент полуночи Europe/Moscow для календарной даты.
 */
function moscowMidnight(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) - MOSCOW_OFFSET_MINUTES * 60_000;
}

function formatDateTime(timestamp: number): string {
  const shifted = new Date(timestamp + MOSCOW_OFFSET_MINUTES * 60_000);
  const iso = shifted.toISOString();
  return `${iso.replace(".000Z", "+03:00")}`;
}

function formatSlotTime(dayTimestamp: number, minutesFromMidnight: number): string {
  return formatDateTime(dayTimestamp + minutesFromMidnight * 60_000);
}

export interface ComputeSlotsOptions {
  /**
   * Текущий момент времени. Инжектится в тестах, чтобы правила
   * не зависели от реальной даты.
   */
  now?: () => Date;

  /**
   * Существующие Встречи, которые вычитаются из окна записи:
   * забронированное время недоступно для новых Бронирований.
   */
  bookings?: BookedInterval[];
}

/**
 * Вычисляет свободные Слоты для Типа встречи заданной длительности.
 */
export function computeAvailableSlots(
  durationMinutes: number,
  options: ComputeSlotsOptions = {},
): Slot[] {
  const now = options.now?.() ?? new Date();
  const booked = (options.bookings ?? []).map((interval) => ({
    start: new Date(interval.start).getTime(),
    end: new Date(interval.end).getTime(),
  }));

  const [year, month, day] = moscowToday(now);
  const slots: Slot[] = [];

  for (let dayOffset = 1; dayOffset <= WINDOW_DAYS; dayOffset += 1) {
    const dayTimestamp = moscowMidnight(year, month, day) + dayOffset * 86_400_000;
    const lastStartMinutes = WORK_DAY_END_MINUTES - durationMinutes;

    for (
      let startMinutes = WORK_DAY_START_MINUTES;
      startMinutes <= lastStartMinutes;
      startMinutes += START_STEP_MINUTES
    ) {
      const start = dayTimestamp + startMinutes * 60_000;
      const end = start + durationMinutes * 60_000;

      const isBooked = booked.some((interval) =>
        overlaps(start, end, interval.start, interval.end),
      );
      if (isBooked) {
        continue;
      }

      slots.push({
        start: formatSlotTime(dayTimestamp, startMinutes),
        end: formatSlotTime(dayTimestamp, startMinutes + durationMinutes),
      });
    }
  }

  return slots;
}
