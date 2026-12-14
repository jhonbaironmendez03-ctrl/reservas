import { VENUES } from '../data/venues';
import { CalendarWeek, Venue } from '../types/booking';
import { OccupancyIndex, makeCellKey } from './conflictDetector';
import { parseDateParts } from './dateUtils';

export interface VenueWeekAvailabilitySummary {
  venue: Venue;
  totalCabins: number;
  freeDays: number;
  totalDays: number;
  percentage: number;
  lines: string[];
}

export interface PaxCapacityWeekSummary {
  paxCapacity: number;
  freeDays: number;
  totalDays: number;
  percentage: number;
}

export interface MatrixWeekCell {
  weekIndex: number;
  freeDays: number;
  totalDays: number;
  percentage: number;
}

export interface VenueMatrixRow {
  venue: Venue;
  cells: MatrixWeekCell[];
}

export interface ExecutiveDashboardData {
  activeWeek: CalendarWeek;
  totalFreeDays: number;
  totalNetworkDays: number;
  networkPercentage: number;
  topVenue: VenueWeekAvailabilitySummary;
  lowestVenues: VenueWeekAvailabilitySummary[];
  rankedVenues: VenueWeekAvailabilitySummary[];
  paxBreakdown: PaxCapacityWeekSummary[];
  bestLargeGroupPax: PaxCapacityWeekSummary | null;
  matrixWeeks: CalendarWeek[];
  matrixRows: VenueMatrixRow[];
}

const MONTHS_SHORT_ES = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

const MONTHS_LONG_ES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

const DAY_SHORT_ES: Record<string, string> = {
  MARTES: 'Mar',
  MIERCOLES: 'Mié',
  JUEVES: 'Jue',
  VIERNES: 'Vie',
  SABADO: 'Sáb',
  DOMINGO: 'Dom',
  LUNES: 'Lun',
};

export function formatExecutiveWeekTitle(week: CalendarWeek): string {
  const s = parseDateParts(week.startDate);
  const e = parseDateParts(week.endDate);
  if (s.year === e.year && s.month === e.month) {
    return `Semana del ${s.day} al ${e.day} de ${MONTHS_LONG_ES[s.month - 1]} ${s.year}`;
  }
  if (s.year === e.year) {
    return `Semana del ${s.day} de ${MONTHS_LONG_ES[s.month - 1]} al ${e.day} de ${MONTHS_LONG_ES[e.month - 1]} ${s.year}`;
  }
  return `Semana del ${s.day} de ${MONTHS_LONG_ES[s.month - 1]} ${s.year} al ${e.day} de ${MONTHS_LONG_ES[e.month - 1]} ${e.year}`;
}

export function formatExecutiveCompactRange(week: CalendarWeek): string {
  const s = parseDateParts(week.startDate);
  const e = parseDateParts(week.endDate);
  if (s.month === e.month) {
    return `${s.day}–${e.day} ${MONTHS_SHORT_ES[s.month - 1]}`;
  }
  return `${s.day} ${MONTHS_SHORT_ES[s.month - 1]}–${e.day} ${MONTHS_SHORT_ES[e.month - 1]}`;
}

export function formatTodaySpanishShort(): string {
  const now = new Date();
  const day = now.getDate();
  const month = MONTHS_SHORT_ES[now.getMonth()];
  const year = now.getFullYear();
  return `${day} ${month} ${year}`;
}

function summarizeVenueWeekInPlainWords(
  venue: Venue,
  week: CalendarWeek,
  occupancyIndex: OccupancyIndex
): VenueWeekAvailabilitySummary {
  let freeDays = 0;
  let totalDays = 0;
  let totalCabins = 0;

  const fullWeekByPax = new Map<number, string[]>();
  const partialRanges: {
    startCol: number;
    endCol: number;
    pax: number;
    cabinLabel: string;
  }[] = [];

  for (const group of venue.groups) {
    for (const cabin of group.cabins) {
      totalCabins += 1;
      totalDays += 7;

      const freeCols: number[] = [];
      week.days.forEach((day, col) => {
        const list = occupancyIndex.byCell.get(
          makeCellKey(venue.id, cabin.label, day.dateStr)
        );
        if (!list || list.length === 0) {
          freeCols.push(col);
        }
      });

      freeDays += freeCols.length;

      if (freeCols.length === 7) {
        const arr = fullWeekByPax.get(cabin.paxCapacity) ?? [];
        arr.push(cabin.label);
        fullWeekByPax.set(cabin.paxCapacity, arr);
      } else if (freeCols.length > 0) {
        // Group contiguous free columns into ranges
        let rStart = freeCols[0];
        let rPrev = freeCols[0];
        for (let i = 1; i < freeCols.length; i++) {
          if (freeCols[i] === rPrev + 1) {
            rPrev = freeCols[i];
          } else {
            partialRanges.push({
              startCol: rStart,
              endCol: rPrev,
              pax: cabin.paxCapacity,
              cabinLabel: cabin.label,
            });
            rStart = freeCols[i];
            rPrev = freeCols[i];
          }
        }
        partialRanges.push({
          startCol: rStart,
          endCol: rPrev,
          pax: cabin.paxCapacity,
          cabinLabel: cabin.label,
        });
      }
    }
  }

  const percentage = totalDays > 0 ? Math.round((freeDays / totalDays) * 100) : 0;
  const lines: string[] = [];

  if (freeDays === 0) {
    lines.push('Toda la semana está ocupada.');
  } else {
    if (fullWeekByPax.size > 0) {
      const parts = Array.from(fullWeekByPax.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([pax, labels]) =>
          labels.length <= 2
            ? `${labels.join(' y ')} (${pax} pers.)`
            : `${labels.length} cab. de ${pax} personas`
        );
      lines.push(`Toda la semana: ${parts.join(', ')}`);
    }

    if (partialRanges.length > 0) {
      // Group partial ranges by identical [startCol, endCol]
      const bySpan = new Map<string, Map<number, number>>();
      for (const r of partialRanges) {
        const spanKey = `${r.startCol}-${r.endCol}`;
        const paxMap = bySpan.get(spanKey) ?? new Map<number, number>();
        paxMap.set(r.pax, (paxMap.get(r.pax) ?? 0) + 1);
        bySpan.set(spanKey, paxMap);
      }

      const sortedSpans = Array.from(bySpan.entries()).sort((a, b) => {
        const [aS] = a[0].split('-').map(Number);
        const [bS] = b[0].split('-').map(Number);
        return aS - bS;
      });

      const maxPartialLines = fullWeekByPax.size > 0 ? 2 : 3;
      sortedSpans.slice(0, maxPartialLines).forEach(([spanKey, paxMap]) => {
        const [sCol, eCol] = spanKey.split('-').map(Number);
        const sDay = week.days[sCol];
        const eDay = week.days[eCol];
        const dateLabel =
          sCol === eCol
            ? `${DAY_SHORT_ES[sDay.dayName]} ${sDay.dayNumber}`
            : `${DAY_SHORT_ES[sDay.dayName]} ${sDay.dayNumber} al ${DAY_SHORT_ES[eDay.dayName]} ${eDay.dayNumber}`;

        const paxParts = Array.from(paxMap.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([pax, count]) =>
            count === 1 ? `1 cab. de ${pax} pers.` : `${count} cab. de ${pax} pers.`
          );

        lines.push(`${dateLabel}: ${paxParts.join(', ')}`);
      });

      if (sortedSpans.length > maxPartialLines) {
        lines.push(`+${sortedSpans.length - maxPartialLines} tramos libres adicionales esta semana.`);
      }
    }

    if (percentage < 25 && fullWeekByPax.size === 0) {
      lines.push('El resto de la semana está casi llena.');
    }
  }

  return {
    venue,
    totalCabins,
    freeDays,
    totalDays,
    percentage,
    lines,
  };
}

export function computeExecutiveDashboard(
  weeks: CalendarWeek[],
  weekIndex: number,
  occupancyIndex: OccupancyIndex
): ExecutiveDashboardData {
  const activeWeek = weeks[weekIndex] ?? weeks[0];

  const venueSummaries = VENUES.map((venue) =>
    summarizeVenueWeekInPlainWords(venue, activeWeek, occupancyIndex)
  );

  const totalFreeDays = venueSummaries.reduce((acc, v) => acc + v.freeDays, 0);
  const totalNetworkDays = venueSummaries.reduce((acc, v) => acc + v.totalDays, 0);
  const networkPercentage =
    totalNetworkDays > 0 ? Math.round((totalFreeDays / totalNetworkDays) * 100) : 0;

  const rankedVenues = [...venueSummaries].sort(
    (a, b) => b.percentage - a.percentage || b.freeDays - a.freeDays
  );

  const topVenue = rankedVenues[0];
  const ascendingVenues = [...venueSummaries].sort(
    (a, b) => a.percentage - b.percentage || a.freeDays - b.freeDays
  );
  const lowestVenues = ascendingVenues.slice(0, 2);

  // PAX breakdown across all 9 venues for activeWeek
  const paxMap = new Map<number, { freeDays: number; totalDays: number }>();
  for (const venue of VENUES) {
    for (const group of venue.groups) {
      for (const cabin of group.cabins) {
        const entry = paxMap.get(cabin.paxCapacity) ?? { freeDays: 0, totalDays: 0 };
        entry.totalDays += 7;
        for (const day of activeWeek.days) {
          const list = occupancyIndex.byCell.get(
            makeCellKey(venue.id, cabin.label, day.dateStr)
          );
          if (!list || list.length === 0) {
            entry.freeDays += 1;
          }
        }
        paxMap.set(cabin.paxCapacity, entry);
      }
    }
  }

  const paxBreakdown: PaxCapacityWeekSummary[] = Array.from(paxMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([paxCapacity, stats]) => ({
      paxCapacity,
      freeDays: stats.freeDays,
      totalDays: stats.totalDays,
      percentage:
        stats.totalDays > 0 ? Math.round((stats.freeDays / stats.totalDays) * 100) : 0,
    }));

  const largeGroups = paxBreakdown.filter((p) => p.paxCapacity >= 6);
  const bestLargeGroupPax =
    (largeGroups.length > 0 ? largeGroups : paxBreakdown).sort(
      (a, b) => b.freeDays - a.freeDays
    )[0] ?? null;

  // Next 6 consecutive weeks starting at weekIndex
  const startIdx = Math.min(weekIndex, Math.max(0, weeks.length - 6));
  const matrixWeeks = weeks.slice(startIdx, startIdx + 6);

  const matrixRows: VenueMatrixRow[] = VENUES.map((venue) => {
    const cells: MatrixWeekCell[] = matrixWeeks.map((w) => {
      let free = 0;
      let total = 0;
      for (const group of venue.groups) {
        for (const cabin of group.cabins) {
          total += 7;
          for (const day of w.days) {
            const list = occupancyIndex.byCell.get(
              makeCellKey(venue.id, cabin.label, day.dateStr)
            );
            if (!list || list.length === 0) {
              free += 1;
            }
          }
        }
      }
      return {
        weekIndex: w.index,
        freeDays: free,
        totalDays: total,
        percentage: total > 0 ? Math.round((free / total) * 100) : 0,
      };
    });

    return { venue, cells };
  });

  return {
    activeWeek,
    totalFreeDays,
    totalNetworkDays,
    networkPercentage,
    topVenue,
    lowestVenues,
    rankedVenues,
    paxBreakdown,
    bestLargeGroupPax,
    matrixWeeks,
    matrixRows,
  };
}

export function buildExecutivePlainTextSummary(data: ExecutiveDashboardData): string {
  const lines: string[] = [];
  lines.push('DISPONIBILIDAD SEMANAL DE SEDES');
  lines.push(`${formatExecutiveWeekTitle(data.activeWeek)}`);
  lines.push('');
  lines.push(`• Días libres en toda la red: ${data.totalFreeDays} de ${data.totalNetworkDays} días-cabaña`);
  lines.push(`• Disponibilidad global de la red: ${data.networkPercentage}%`);
  lines.push(
    `• Sede con más libre: ${data.topVenue.venue.name} (${data.topVenue.percentage}% libre)`
  );
  if (data.lowestVenues.length > 0) {
    const lowText = data.lowestVenues
      .map((v) => `${v.venue.name} (${v.percentage}%)`)
      .join(' y ');
    lines.push(`• Sedes con menor disponibilidad: ${lowText}`);
  }
  lines.push('');
  lines.push('RANKING DE DISPONIBILIDAD POR SEDE:');
  for (const item of data.rankedVenues) {
    lines.push(`- ${item.venue.name}: ${item.percentage}% libre (${item.freeDays}/${item.totalDays} días)`);
  }
  lines.push('');
  lines.push('QUÉ VENDER ESTA SEMANA:');
  for (const item of data.rankedVenues) {
    lines.push(`* ${item.venue.name} (${item.percentage}% libre): ${item.lines.join(' | ')}`);
  }
  return lines.join('\n');
}
