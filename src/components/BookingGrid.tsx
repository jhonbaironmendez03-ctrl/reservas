import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import { Booking, CalendarWeek, ConflictSlot, Venue } from '../types/booking';
import { OccupancyIndex, makeCellKey } from '../utils/conflictDetector';
import { addDays, diffDays, getInclusiveDaysCount } from '../utils/dateUtils';

interface BookingGridProps {
  venue: Venue;
  week: CalendarWeek;
  bookings: Booking[];
  occupancyIndex: OccupancyIndex;
  onSelectBooking: (booking: Booking, hasConflict: boolean) => void;
  onSelectConflict: (conflict: ConflictSlot) => void;
}

interface PositionedBooking {
  booking: Booking;
  startCol: number; // 0..6
  span: number;     // 1..7
  lane: number;
  continuesLeft: boolean;
  continuesRight: boolean;
  hasConflictInWeek: boolean;
}

function packBookingsForCabin(
  cabinBookings: Booking[],
  week: CalendarWeek,
  occupancyIndex: OccupancyIndex,
  venueId: string,
  cabinLabel: string
): { items: PositionedBooking[]; laneCount: number } {
  const segments: Omit<PositionedBooking, 'lane'>[] = [];

  for (const booking of cabinBookings) {
    const totalDays = getInclusiveDaysCount(booking.startDate, booking.endDate);
    const occupiedStart = booking.startDate;
    const occupiedEnd = addDays(booking.startDate, totalDays - 1);

    if (occupiedEnd < week.startDate || occupiedStart > week.endDate) {
      continue;
    }

    const visStart = occupiedStart < week.startDate ? week.startDate : occupiedStart;
    const visEnd = occupiedEnd > week.endDate ? week.endDate : occupiedEnd;

    const startCol = diffDays(week.startDate, visStart);
    const endCol = diffDays(week.startDate, visEnd);
    const span = endCol - startCol + 1;

    let hasConflictInWeek = false;
    for (let col = startCol; col <= endCol; col++) {
      const dayStr = week.days[col].dateStr;
      const cellList = occupancyIndex.byCell.get(makeCellKey(venueId, cabinLabel, dayStr));
      if (cellList && cellList.length > 1) {
        hasConflictInWeek = true;
        break;
      }
    }

    segments.push({
      booking,
      startCol,
      span,
      continuesLeft: occupiedStart < week.startDate,
      continuesRight: occupiedEnd > week.endDate,
      hasConflictInWeek,
    });
  }

  segments.sort((a, b) => a.startCol - b.startCol || b.span - a.span);

  const laneEndCol: number[] = [];
  const items: PositionedBooking[] = [];

  for (const seg of segments) {
    const segEnd = seg.startCol + seg.span - 1;
    let assignedLane = laneEndCol.findIndex((lastCol) => lastCol < seg.startCol);
    if (assignedLane === -1) {
      assignedLane = laneEndCol.length;
      laneEndCol.push(segEnd);
    } else {
      laneEndCol[assignedLane] = segEnd;
    }
    items.push({ ...seg, lane: assignedLane });
  }

  return {
    items,
    laneCount: Math.max(1, laneEndCol.length),
  };
}

function getBookingBarClasses(booking: Booking, hasConflict: boolean): string {
  if (hasConflict) {
    return 'bg-red-50/95 border-red-500 text-red-950 hover:bg-red-100 shadow-xs';
  }
  switch (booking.status) {
    case 'confirmada':
      return 'bg-[#DCF5E3] border-[#78C692] text-[#14532D] hover:bg-[#CBEED6]';
    case 'pendiente':
      return 'bg-[#D8ECFA] border-[#6EB4E4] text-[#0C4A6E] hover:bg-[#C6E3F7]';
    case 'bloqueada':
      return 'bg-slate-200/90 border-slate-400 text-slate-800 hover:bg-slate-300/80';
  }
}

function getBookingBarLabel(booking: Booking): string {
  const statusDisplay =
    booking.rawStatus ??
    (booking.status === 'confirmada'
      ? 'Reservado'
      : booking.status === 'pendiente'
        ? 'Pre-reserva'
        : 'Bloqueada');

  if (booking.status === 'bloqueada') {
    return `${booking.clientName} · ${statusDisplay}`;
  }
  const paxText = booking.pax > 0 ? ` (${booking.pax} PAX)` : '';
  return `${booking.clientName}${paxText} · ${statusDisplay}`;
}

export function BookingGrid({
  venue,
  week,
  bookings,
  occupancyIndex,
  onSelectBooking,
  onSelectConflict,
}: BookingGridProps) {
  const venueBookings = bookings.filter((b) => b.venueId === venue.id);

  return (
    <div className="w-full overflow-x-auto bg-white border border-slate-200 rounded-xl shadow-xs">
      <div className="min-w-[860px]">
        {/* Header Row: Year + 7 Fuchsia Day Columns (Martes a Lunes) */}
        <div className="grid grid-cols-[144px_repeat(7,minmax(0,1fr))] border-b border-slate-200">
          <div className="flex items-center justify-center px-3 py-3 bg-white border-r border-slate-200">
            <span className="font-mono-tabular text-base font-bold tracking-tight text-slate-900">
              {week.yearLabel}
            </span>
          </div>

          {week.days.map((day) => (
            <div
              key={day.dateStr}
              className="flex flex-col items-center justify-center px-2 py-2.5 bg-[#E91E63] text-white border-r border-pink-400/50 last:border-r-0 select-none"
            >
              <span className="font-mono-tabular text-sm font-semibold leading-tight">
                {day.shortDate}
              </span>
              <span className="text-[11px] font-bold tracking-wider uppercase leading-tight mt-0.5 text-pink-50">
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
                const cabinBookings = venueBookings.filter(
                  (b) => b.cabinLabel.toLowerCase() === cabin.label.toLowerCase()
                );

                const { items, laneCount } = packBookingsForCabin(
                  cabinBookings,
                  week,
                  occupancyIndex,
                  venue.id,
                  cabin.label
                );

                const hasAnyConflictInRow = week.days.some((d) => {
                  const list = occupancyIndex.byCell.get(
                    makeCellKey(venue.id, cabin.label, d.dateStr)
                  );
                  return list && list.length > 1;
                });

                const laneHeightPx = 34;
                const conflictHeaderPx = hasAnyConflictInRow ? 24 : 0;
                const rowMinHeight = Math.max(42, laneCount * laneHeightPx + conflictHeaderPx + 8);

                return (
                  <div
                    key={cabin.id}
                    className="grid grid-cols-[144px_repeat(7,minmax(0,1fr))] border-b border-slate-200 last:border-b-0 group"
                  >
                    {/* Cabin Label Cell */}
                    <div
                      className="flex items-center justify-center px-3 py-2 bg-white border-r border-slate-200 text-[13px] font-semibold text-slate-800 group-hover:bg-slate-50/70 transition-colors"
                      style={{ minHeight: `${rowMinHeight}px` }}
                    >
                      {cabin.label}
                    </div>

                    {/* 7 Day Cells Container */}
                    <div
                      className="col-span-7 relative grid grid-cols-7"
                      style={{ minHeight: `${rowMinHeight}px` }}
                    >
                      {/* Background Day Columns + Conflict Cells */}
                      {week.days.map((day) => {
                        const cellBookings =
                          occupancyIndex.byCell.get(
                            makeCellKey(venue.id, cabin.label, day.dateStr)
                          ) ?? [];
                        const isConflict = cellBookings.length > 1;

                        return (
                          <div
                            key={day.dateStr}
                            className={`border-r border-slate-200 last:border-r-0 relative transition-colors duration-150 ${
                              isConflict
                                ? 'bg-red-600 text-white cursor-pointer hover:bg-red-700 active:brightness-95'
                                : 'bg-white group-hover:bg-slate-50/40'
                            }`}
                            onClick={
                              isConflict
                                ? () =>
                                    onSelectConflict({
                                      venueId: venue.id,
                                      venueName: venue.name,
                                      cabinLabel: cabin.label,
                                      dateStr: day.dateStr,
                                      bookings: cellBookings,
                                    })
                                : undefined
                            }
                            title={
                              isConflict
                                ? `Cruce de reservas (${cellBookings.length}) el ${day.shortDate}. Haz clic para ver detalles.`
                                : undefined
                            }
                          >
                            {isConflict && (
                              <div className="flex items-center justify-center gap-1 px-1.5 pt-1 text-[10px] font-bold uppercase tracking-tight text-white select-none">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span className="truncate">Cruce de reservas</span>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Horizontal Booking Bars Layer */}
                      {items.map((item) => {
                        const leftPct = (item.startCol / 7) * 100;
                        const widthPct = (item.span / 7) * 100;
                        const topPx = conflictHeaderPx + 5 + item.lane * laneHeightPx;

                        return (
                          <button
                            key={`${item.booking.id}-${item.startCol}`}
                            type="button"
                            onClick={() => onSelectBooking(item.booking, item.hasConflictInWeek)}
                            style={{
                              left: `calc(${leftPct}% + 3px)`,
                              width: `calc(${widthPct}% - 6px)`,
                              top: `${topPx}px`,
                              height: `${laneHeightPx - 6}px`,
                            }}
                            className={`absolute z-10 flex items-center justify-between gap-1 px-2.5 rounded-md border text-xs font-semibold transition-all duration-150 hover:scale-[1.015] hover:shadow-sm hover:z-20 active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-pink-600 ${getBookingBarClasses(
                              item.booking,
                              item.hasConflictInWeek
                            )}`}
                            title={`${item.booking.clientName} · ${item.booking.startDate} a ${item.booking.endDate}`}
                          >
                            <span className="flex items-center gap-1 min-w-0">
                              {item.continuesLeft && (
                                <ChevronLeft className="w-3 h-3 shrink-0 opacity-70" />
                              )}
                              <span className="truncate">{getBookingBarLabel(item.booking)}</span>
                            </span>
                            {item.continuesRight && (
                              <ChevronRight className="w-3 h-3 shrink-0 opacity-70" />
                            )}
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
