import { Cabin, Venue } from '../types/booking';
import { OccupancyIndex, makeCellKey } from './conflictDetector';
import {
  CALENDAR_END_DATE,
  CALENDAR_START_DATE,
  addDays,
  diffDays,
  parseDateParts,
} from './dateUtils';

export interface CalendarMonthDef {
  id: string;
  label: string;
  shortLabel: string;
  startDate: string; // YYYY-MM-DD inclusive
  endDate: string;   // YYYY-MM-DD inclusive
  totalDays: number;
}

export const CALENDAR_MONTHS: CalendarMonthDef[] = [
  {
    id: '2026-12',
    label: 'Diciembre 2026',
    shortLabel: 'Dic 26',
    startDate: '2026-12-15',
    endDate: '2026-12-31',
    totalDays: 17,
  },
  {
    id: '2027-01',
    label: 'Enero 2027',
    shortLabel: 'Ene 27',
    startDate: '2027-01-01',
    endDate: '2027-01-31',
    totalDays: 31,
  },
  {
    id: '2027-02',
    label: 'Febrero 2027',
    shortLabel: 'Feb 27',
    startDate: '2027-02-01',
    endDate: '2027-02-28',
    totalDays: 28,
  },
  {
    id: '2027-03',
    label: 'Marzo 2027',
    shortLabel: 'Mar 27',
    startDate: '2027-03-01',
    endDate: '2027-03-31',
    totalDays: 31,
  },
  {
    id: '2027-04',
    label: 'Abril 2027',
    shortLabel: 'Abr 27',
    startDate: '2027-04-01',
    endDate: '2027-04-30',
    totalDays: 30,
  },
  {
    id: '2027-05',
    label: 'Mayo 2027',
    shortLabel: 'May 27',
    startDate: '2027-05-01',
    endDate: '2027-05-31',
    totalDays: 31,
  },
  {
    id: '2027-06',
    label: 'Junio 2027',
    shortLabel: 'Jun 27',
    startDate: '2027-06-01',
    endDate: '2027-06-28',
    totalDays: 28,
  },
];

export const FULL_PERIOD_DEF: CalendarMonthDef = {
  id: 'all',
  label: 'Todos los meses (Resumen general)',
  shortLabel: 'Total',
  startDate: CALENDAR_START_DATE,
  endDate: CALENDAR_END_DATE,
  totalDays: 196,
};

export interface DateRangeSegment {
  startDate: string;
  endDate: string;
  daysCount: number;
}

export interface MonthlyWeekSlice {
  label: string;
  freeDays: number;
  totalDays: number;
}

export interface CabinPeriodAvailability {
  cabin: Cabin;
  period: CalendarMonthDef;
  freeDates: string[];
  freeDaysCount: number;
  totalDaysCount: number;
  percentage: number;
  ranges: DateRangeSegment[];
  weekSlices: MonthlyWeekSlice[];
  perMonthCounts: { month: CalendarMonthDef; freeDays: number; percentage: number }[];
}

export interface GroupPeriodAvailability {
  groupId: string;
  bannerTitle: string;
  paxCapacity: number;
  cabins: CabinPeriodAvailability[];
  totalFreeDays: number;
  totalPossibleDays: number;
  percentage: number;
}

export interface VenuePeriodDashboardData {
  venue: Venue;
  period: CalendarMonthDef;
  groups: GroupPeriodAvailability[];
  totalFreeDays: number;
  totalPossibleDays: number;
  globalPercentage: number;
  topCabin: CabinPeriodAvailability | null;
  topCabinTieCount: number;
  topPaxGroup: GroupPeriodAvailability | null;
}

const WEEKDAY_SHORT_SPANISH = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTH_SHORT_SPANISH = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

export function formatSlashDate(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function formatWeekdayAndSlashDate(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const weekday = WEEKDAY_SHORT_SPANISH[utc.getUTCDay()];
  return `${weekday} ${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

function formatCompactRangeLabel(startStr: string, endStr: string): string {
  const s = parseDateParts(startStr);
  const e = parseDateParts(endStr);
  if (startStr === endStr) {
    return `${s.day} ${MONTH_SHORT_SPANISH[s.month - 1]}`;
  }
  if (s.month === e.month) {
    return `${s.day}-${e.day} ${MONTH_SHORT_SPANISH[s.month - 1]}`;
  }
  return `${s.day} ${MONTH_SHORT_SPANISH[s.month - 1]}-${e.day} ${MONTH_SHORT_SPANISH[e.month - 1]}`;
}

function buildContiguousRanges(dates: string[]): DateRangeSegment[] {
  if (dates.length === 0) return [];
  const ranges: DateRangeSegment[] = [];
  let start = dates[0];
  let prev = dates[0];

  for (let i = 1; i < dates.length; i++) {
    const curr = dates[i];
    if (diffDays(prev, curr) === 1) {
      prev = curr;
    } else {
      ranges.push({
        startDate: start,
        endDate: prev,
        daysCount: diffDays(start, prev) + 1,
      });
      start = curr;
      prev = curr;
    }
  }

  ranges.push({
    startDate: start,
    endDate: prev,
    daysCount: diffDays(start, prev) + 1,
  });

  return ranges;
}

/**
 * Splits a specific month into Tuesday-to-Monday slices clipped strictly to [month.startDate, month.endDate].
 * Guarantees days never bleed across month boundaries.
 */
function computeMonthlyWeekSlices(
  month: CalendarMonthDef,
  freeSet: Set<string>
): MonthlyWeekSlice[] {
  const slices: MonthlyWeekSlice[] = [];
  let cursor = month.startDate;

  while (cursor <= month.endDate) {
    const { year, month: m, day } = parseDateParts(cursor);
    const utcDay = new Date(Date.UTC(year, m - 1, day)).getUTCDay(); // 0=Sun..6=Sat, Tue=2, Mon=1
    // Days until next Monday (inclusive): Tue(2)->6, Wed(3)->5, ..., Sun(0)->1, Mon(1)->0
    const daysUntilMonday = (1 - utcDay + 7) % 7;
    const weekMonday = addDays(cursor, daysUntilMonday);
    const sliceEnd = weekMonday <= month.endDate ? weekMonday : month.endDate;

    const totalDays = diffDays(cursor, sliceEnd) + 1;
    let freeDays = 0;
    for (let i = 0; i < totalDays; i++) {
      if (freeSet.has(addDays(cursor, i))) {
        freeDays += 1;
      }
    }

    slices.push({
      label: formatCompactRangeLabel(cursor, sliceEnd),
      freeDays,
      totalDays,
    });

    cursor = addDays(sliceEnd, 1);
  }

  return slices;
}

function getFreeDatesInRange(
  venueId: string,
  cabinLabel: string,
  startDate: string,
  endDate: string,
  occupancyIndex: OccupancyIndex
): string[] {
  const total = diffDays(startDate, endDate) + 1;
  const freeDates: string[] = [];

  for (let i = 0; i < total; i++) {
    const d = addDays(startDate, i);
    const cellBookings = occupancyIndex.byCell.get(makeCellKey(venueId, cabinLabel, d));
    if (!cellBookings || cellBookings.length === 0) {
      freeDates.push(d);
    }
  }

  return freeDates;
}

export function computeVenueMonthlyDashboard(
  venue: Venue,
  selectedPeriodId: string,
  occupancyIndex: OccupancyIndex
): VenuePeriodDashboardData {
  const period =
    selectedPeriodId === FULL_PERIOD_DEF.id
      ? FULL_PERIOD_DEF
      : CALENDAR_MONTHS.find((m) => m.id === selectedPeriodId) ?? CALENDAR_MONTHS[0];

  const isFullPeriod = period.id === FULL_PERIOD_DEF.id;

  const groups: GroupPeriodAvailability[] = [];
  let totalFreeDays = 0;
  let totalPossibleDays = 0;

  let bestCabin: CabinPeriodAvailability | null = null;
  let topCabinTieCount = 0;
  let bestGroup: GroupPeriodAvailability | null = null;

  for (const group of venue.groups) {
    const cabinItems: CabinPeriodAvailability[] = [];
    let groupFreeDays = 0;
    let groupPossibleDays = 0;

    for (const cabin of group.cabins) {
      const perMonthCounts = CALENDAR_MONTHS.map((m) => {
        const monthFreeDates = getFreeDatesInRange(
          venue.id,
          cabin.label,
          m.startDate,
          m.endDate,
          occupancyIndex
        );
        const freeDays = monthFreeDates.length;
        const pct = m.totalDays > 0 ? Math.round((freeDays / m.totalDays) * 100) : 0;
        return { month: m, freeDays, percentage: pct };
      });

      const freeDates = getFreeDatesInRange(
        venue.id,
        cabin.label,
        period.startDate,
        period.endDate,
        occupancyIndex
      );

      const freeDaysCount = freeDates.length;
      const totalDaysCount = period.totalDays;
      const percentage =
        totalDaysCount > 0 ? Math.round((freeDaysCount / totalDaysCount) * 100) : 0;

      const freeSet = new Set(freeDates);
      const weekSlices = isFullPeriod ? [] : computeMonthlyWeekSlices(period, freeSet);
      const ranges = buildContiguousRanges(freeDates);

      const item: CabinPeriodAvailability = {
        cabin,
        period,
        freeDates,
        freeDaysCount,
        totalDaysCount,
        percentage,
        ranges,
        weekSlices,
        perMonthCounts,
      };

      cabinItems.push(item);
      groupFreeDays += freeDaysCount;
      groupPossibleDays += totalDaysCount;

      if (!bestCabin || freeDaysCount > bestCabin.freeDaysCount) {
        bestCabin = item;
        topCabinTieCount = 1;
      } else if (bestCabin && freeDaysCount === bestCabin.freeDaysCount) {
        topCabinTieCount += 1;
      }
    }

    const groupPct =
      groupPossibleDays > 0 ? Math.round((groupFreeDays / groupPossibleDays) * 100) : 0;

    const groupSummary: GroupPeriodAvailability = {
      groupId: group.id,
      bannerTitle: group.bannerTitle,
      paxCapacity: group.paxCapacity,
      cabins: cabinItems,
      totalFreeDays: groupFreeDays,
      totalPossibleDays: groupPossibleDays,
      percentage: groupPct,
    };

    groups.push(groupSummary);
    totalFreeDays += groupFreeDays;
    totalPossibleDays += groupPossibleDays;

    if (!bestGroup || groupFreeDays > bestGroup.totalFreeDays) {
      bestGroup = groupSummary;
    }
  }

  const globalPercentage =
    totalPossibleDays > 0 ? Math.round((totalFreeDays / totalPossibleDays) * 100) : 0;

  return {
    venue,
    period,
    groups,
    totalFreeDays,
    totalPossibleDays,
    globalPercentage,
    topCabin: bestCabin,
    topCabinTieCount,
    topPaxGroup: bestGroup,
  };
}
