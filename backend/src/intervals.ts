/**
 * Общие операции над интервалами времени в миллисекундах.
 */

/**
 * Пересекаются ли два интервала. Стыковка «конец = начало»
 * пересечением не считается.
 */
export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}
