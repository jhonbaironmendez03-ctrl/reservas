import { Booking, ConflictSlot } from '../types/booking';
import { CALENDAR_END_DATE, CALENDAR_START_DATE, getOccupiedDates } from './dateUtils';

export interface OccupancyIndex {
  byCell: Map<string, Booking[]>; // key: `${venueId}::${cabinLabel}::${dateStr}`
  conflicts: ConflictSlot[];
  conflictsByVenue: Map<string, ConflictSlot[]>;
  bookingsByVenue: Map<string, Booking[]>;
}

export function makeCellKey(venueId: string, cabinLabel: string, dateStr: string): string {
  return `${venueId}::${cabinLabel}::${dateStr}`;
}

export function buildOccupancyIndex(bookings: Booking[]): OccupancyIndex {
  const byCell = new Map<string, Booking[]>();
  const bookingsByVenue = new Map<string, Booking[]>();

  for (const booking of bookings) {
    const venueList = bookingsByVenue.get(booking.venueId) ?? [];
    venueList.push(booking);
    bookingsByVenue.set(booking.venueId, venueList);

    const occupiedDates = getOccupiedDates(booking);
    for (const dateStr of occupiedDates) {
      // Only index dates within the visible calendar window so conflicts match visible grid cells
      if (dateStr < CALENDAR_START_DATE || dateStr > CALENDAR_END_DATE) {
        continue;
      }
      const key = makeCellKey(booking.venueId, booking.cabinLabel, dateStr);
      const list = byCell.get(key) ?? [];
      list.push(booking);
      byCell.set(key, list);
    }
  }

  const conflicts: ConflictSlot[] = [];
  const conflictsByVenue = new Map<string, ConflictSlot[]>();

  for (const [key, cellBookings] of byCell.entries()) {
    if (cellBookings.length > 1) {
      const [venueId, cabinLabel, dateStr] = key.split('::');
      const slot: ConflictSlot = {
        venueId,
        venueName: cellBookings[0].venueName,
        cabinLabel,
        dateStr,
        bookings: cellBookings,
      };
      conflicts.push(slot);

      const vConflicts = conflictsByVenue.get(venueId) ?? [];
      vConflicts.push(slot);
      conflictsByVenue.set(venueId, vConflicts);
    }
  }

  conflicts.sort((a, b) => a.dateStr.localeCompare(b.dateStr));

  return {
    byCell,
    conflicts,
    conflictsByVenue,
    bookingsByVenue,
  };
}
