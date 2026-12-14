import { Booking, CalendarWeek, WeekDay } from '../types/booking';

export const CALENDAR_START_DATE = '2026-12-15'; // Martes
export const CALENDAR_END_DATE = '2027-06-28';   // Lunes

const MONTHS_SHORT_LOWER = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

const MONTHS_SHORT_TITLE = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

const MONTHS_LONG_SPANISH = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

// Strict Tuesday-to-Monday column order (indexed from week start offset 0..6)
const WEEKDAY_NAMES_TUE_TO_MON = [
  'MARTES',
  'MIERCOLES',
  'JUEVES',
  'VIERNES',
  'SABADO',
  'DOMINGO',
  'LUNES',
];

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function formatDateStr(year: number, month: number, day: number): string {
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function addDays(dateStr: string, days: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return formatDateStr(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

export function diffDays(startStr: string, endStr: string): number {
  const a = parseDateParts(startStr);
  const b = parseDateParts(endStr);
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / 86400000);
}

export function formatDisplayDate(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  return `${day} ${MONTHS_SHORT_TITLE[month - 1]} ${year}`;
}

export function formatLongSpanishDate(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  return `${day} de ${MONTHS_LONG_SPANISH[month - 1]} de ${year}`;
}

export function getInclusiveDaysCount(startDate: string, endDate: string): number {
  const diff = diffDays(startDate, endDate);
  return diff < 0 ? 1 : diff + 1;
}

/**
 * Returns all YYYY-MM-DD dates occupied by a booking.
 * Inclusive rule: [startDate, endDate] (both fecha_ingreso and fecha_salida included).
 */
export function getOccupiedDates(booking: Pick<Booking, 'startDate' | 'endDate'>): string[] {
  const totalDays = getInclusiveDaysCount(booking.startDate, booking.endDate);
  const dates: string[] = [];
  for (let i = 0; i < totalDays; i++) {
    dates.push(addDays(booking.startDate, i));
  }
  return dates;
}

export function generateCalendarWeeks(): CalendarWeek[] {
  const weeks: CalendarWeek[] = [];
  let cursor = CALENDAR_START_DATE;
  let index = 0;

  while (cursor <= CALENDAR_END_DATE) {
    const days: WeekDay[] = [];
    for (let offset = 0; offset < 7; offset++) {
      const dateStr = addDays(cursor, offset);
      const { year, month, day } = parseDateParts(dateStr);
      days.push({
        dateStr,
        dayNumber: day,
        shortDate: `${day}-${MONTHS_SHORT_LOWER[month - 1]}`,
        dayName: WEEKDAY_NAMES_TUE_TO_MON[offset],
        year,
      });
    }

    const first = days[0];
    const last = days[6];
    const firstParts = parseDateParts(first.dateStr);
    const lastParts = parseDateParts(last.dateStr);

    const yearLabel =
      first.year === last.year ? String(first.year) : `${first.year} / ${last.year}`;

    const label =
      firstParts.year === lastParts.year
        ? `${firstParts.day} ${MONTHS_SHORT_TITLE[firstParts.month - 1]} - ${lastParts.day} ${MONTHS_SHORT_TITLE[lastParts.month - 1]} ${lastParts.year}`
        : `${firstParts.day} ${MONTHS_SHORT_TITLE[firstParts.month - 1]} ${firstParts.year} - ${lastParts.day} ${MONTHS_SHORT_TITLE[lastParts.month - 1]} ${lastParts.year}`;

    weeks.push({
      index,
      startDate: first.dateStr,
      endDate: last.dateStr,
      label,
      yearLabel,
      days,
    });

    cursor = addDays(cursor, 7);
    index += 1;
  }

  return weeks;
}

export function findWeekIndexForDate(weeks: CalendarWeek[], targetDate: string): number {
  if (targetDate <= weeks[0].startDate) return 0;
  if (targetDate >= weeks[weeks.length - 1].endDate) return weeks.length - 1;
  const idx = weeks.findIndex((w) => targetDate >= w.startDate && targetDate <= w.endDate);
  return idx >= 0 ? idx : 0;
}
