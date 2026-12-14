import {
  AvailabilityCabinDetail,
  AvailabilityRange,
  CalendarWeek,
  Venue,
  WeekDay,
} from '../types/booking';
import { OccupancyIndex, makeCellKey } from '../utils/conflictDetector';

interface AvailabilityGridProps {
  venue: Venue;
  week: CalendarWeek;
  occupancyIndex: OccupancyIndex;
  onSelectCabinAvailability: (detail: AvailabilityCabinDetail) => void;
}

export interface VenueWeekAvailabilityStats {
  cabinsWithAvailability: number;
  totalCabins: number;
  totalAvailableDays: number;
}

export function computeVenueWeekAvailability(
  venue: Venue,
  week: CalendarWeek,
  occupancyIndex: OccupancyIndex
): VenueWeekAvailabilityStats {
  let cabinsWithAvailability = 0;
  let totalCabins = 0;
  let totalAvailableDays = 0;

  for (const group of venue.groups) {
    for (const cabin of group.cabins) {
      totalCabins += 1;
      let cabinFreeDays = 0;

      for (const day of week.days) {
        const cellBookings = occupancyIndex.byCell.get(
          makeCellKey(venue.id, cabin.label, day.dateStr)
        );
        if (!cellBookings || cellBookings.length === 0) {
          cabinFreeDays += 1;
        }
      }

      if (cabinFreeDays > 0) {
        cabinsWithAvailability += 1;
      }
      totalAvailableDays += cabinFreeDays;
    }
  }

  return {
    cabinsWithAvailability,
    totalCabins,
    totalAvailableDays,
  };
}

function getCabinAvailabilityForWeek(
  venue: Venue,
  cabinLabel: string,
  paxCapacity: number,
  week: CalendarWeek,
  occupancyIndex: OccupancyIndex
): AvailabilityCabinDetail {
  const availableDays: WeekDay[] = [];
  const ranges: AvailabilityRange[] = [];

  let currentStartCol = -1;
  let currentDays: WeekDay[] = [];

  week.days.forEach((day, colIndex) => {
    const cellBookings = occupancyIndex.byCell.get(
      makeCellKey(venue.id, cabinLabel, day.dateStr)
    );
    const isFree = !cellBookings || cellBookings.length === 0;

    if (isFree) {
      availableDays.push(day);
      if (currentStartCol === -1) {
        currentStartCol = colIndex;
        currentDays = [day];
      } else {
        currentDays.push(day);
      }
    } else if (currentStartCol !== -1) {
      ranges.push({
        startCol: currentStartCol,
        span: currentDays.length,
        days: currentDays,
      });
      currentStartCol = -1;
      currentDays = [];
    }
  });

  if (currentStartCol !== -1) {
    ranges.push({
      startCol: currentStartCol,
      span: currentDays.length,
      days: currentDays,
    });
  }

  return {
    venueName: venue.name,
    cabinLabel,
    paxCapacity,
    weekLabel: week.label,
    availableDays,
    ranges,
  };
}

export function AvailabilityGrid({
  venue,
  week,
  occupancyIndex,
  onSelectCabinAvailability,
}: AvailabilityGridProps) {
  return (
    <div className="w-full overflow-x-auto bg-white border border-slate-200 rounded-xl shadow-xs">
      <div className="min-w-[860px]">
        {/* Header Row: Year + 7 Emerald Day Columns (Martes a Lunes) */}
        <div className="grid grid-cols-[144px_repeat(7,minmax(0,1fr))] border-b border-slate-200">
          <div className="flex items-center justify-center px-3 py-3 bg-white border-r border-slate-200">
            <span className="font-mono-tabular text-base font-bold tracking-tight text-slate-900">
              {week.yearLabel}
            </span>
          </div>

          {week.days.map((day) => (
            <div
              key={day.dateStr}
              className="flex flex-col items-center justify-center px-2 py-2.5 bg-emerald-700 text-white border-r border-emerald-500/45 last:border-r-0 select-none"
            >
              <span className="font-mono-tabular text-sm font-semibold leading-tight">
                {day.shortDate}
              </span>
              <span className="text-[11px] font-bold tracking-wider uppercase leading-tight mt-0.5 text-emerald-50">
                {day.dayName}
              </span>
            </div>
          ))}
        </div>

        {/* Venue Groups & Cabins */}
        <div>
          {venue.groups.map((group) => (
            <div key={group.id}>
              {/* Gray PAX Category Banner */}
              <div className="grid grid-cols-[144px_repeat(7,minmax(0,1fr))] bg-[#E5E7EB] border-b border-slate-300/80">
                <div className="col-span-8 px-3.5 py-1.5 text-xs font-bold tracking-wide text-slate-800 uppercase">
                  {group.bannerTitle}
                </div>
              </div>

              {/* Cabin Rows */}
              {group.cabins.map((cabin) => {
                const detail = getCabinAvailabilityForWeek(
                  venue,
                  cabin.label,
                  cabin.paxCapacity,
                  week,
                  occupancyIndex
                );

                const freeCount = detail.availableDays.length;
                const countLabel =
                  freeCount === 1 ? '1 día disponible' : `${freeCount} días disponibles`;

                return (
                  <div
                    key={cabin.id}
                    className="grid grid-cols-[144px_repeat(7,minmax(0,1fr))] border-b border-slate-200 last:border-b-0 group"
                  >
                    {/* Cabin Label + Available Count Cell */}
                    <button
                      type="button"
                      onClick={() => onSelectCabinAvailability(detail)}
                      className="flex flex-col items-center justify-center px-2.5 py-1.5 min-h-[44px] bg-white border-r border-slate-200 text-center group-hover:bg-slate-50/80 active:bg-slate-100/80 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700"
                      title={`Ver detalle de disponibilidad de ${cabin.label}`}
                    >
                      <span className="text-[13px] font-semibold text-slate-800 leading-tight">
                        {cabin.label}
                      </span>
                      <span
                        className={`text-[11px] font-semibold font-mono-tabular leading-tight mt-0.5 whitespace-nowrap ${
                          freeCount > 0 ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {countLabel}
                      </span>
                    </button>

                    {/* 7 Day Cells Container */}
                    <div className="col-span-7 relative grid grid-cols-7 min-h-[44px]">
                      {/* Background Day Columns */}
                      {week.days.map((day) => {
                        const cellBookings = occupancyIndex.byCell.get(
                          makeCellKey(venue.id, cabin.label, day.dateStr)
                        );
                        const isFree = !cellBookings || cellBookings.length === 0;

                        return (
                          <div
                            key={day.dateStr}
                            onClick={() => onSelectCabinAvailability(detail)}
                            className={`border-r border-slate-200 last:border-r-0 flex items-center justify-center cursor-pointer transition-colors ${
                              isFree
                                ? 'bg-white hover:bg-emerald-50/40'
                                : 'bg-slate-50/80 hover:bg-slate-100/80'
                            }`}
                            title={
                              isFree
                                ? `${cabin.label}: Disponible el ${day.shortDate}`
                                : `${cabin.label}: Ocupado el ${day.shortDate}`
                            }
                          >
                            {!isFree && (
                              <span className="text-[11px] font-medium text-slate-300 select-none">
                                —
                              </span>
                            )}
                          </div>
                        );
                      })}

                      {/* Horizontal Green Availability Blocks */}
                      {detail.ranges.map((range) => {
                        const leftPct = (range.startCol / 7) * 100;
                        const widthPct = (range.span / 7) * 100;
                        const firstDay = range.days[0];
                        const lastDay = range.days[range.days.length - 1];

                        const label =
                          range.span === 1
                            ? `Disponible (${firstDay.shortDate})`
                            : `Disponible · ${range.span} días (${firstDay.shortDate} al ${lastDay.shortDate})`;

                        return (
                          <button
                            key={`${cabin.id}-free-${range.startCol}`}
                            type="button"
                            onClick={() => onSelectCabinAvailability(detail)}
                            style={{
                              left: `calc(${leftPct}% + 3px)`,
                              width: `calc(${widthPct}% - 6px)`,
                              top: '6px',
                              height: '32px',
                            }}
                            className="absolute z-10 flex items-center justify-center px-2.5 rounded-md border border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 hover:scale-[1.015] hover:shadow-sm hover:z-20 active:scale-[0.99] text-xs font-semibold transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-700"
                            title={`Ver fechas disponibles de ${cabin.label}`}
                          >
                            <span className="truncate">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
