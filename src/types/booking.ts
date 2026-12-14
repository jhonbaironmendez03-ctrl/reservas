export type BookingStatus = 'confirmada' | 'pendiente' | 'bloqueada';

export interface Cabin {
  id: string;
  label: string;
  paxCapacity: number;
}

export interface CabinGroup {
  id: string;
  bannerTitle: string;
  paxCapacity: number;
  cabins: Cabin[];
}

export interface Venue {
  id: string;
  name: string;
  summaryLabel: string;
  groups: CabinGroup[];
}

export interface Booking {
  id: string;
  venueId: string;
  venueName: string;
  cabinLabel: string;
  startDate: string; // YYYY-MM-DD (fecha_ingreso sin hora)
  endDate: string;   // YYYY-MM-DD (fecha_salida sin hora)
  clientName: string;
  pax: number;       // tipo_sede_pax
  status: BookingStatus;
  rawStatus?: string; // Estado exacto recibido en el Excel (ej. "reservado", "pre-reserva")
  identificationNumber?: string; // numero_identificacion
  phone?: string;                // celular
  email?: string;                // correo
  autoAssigned?: boolean;        // true cuando se asignó automáticamente por tipo_sede_pax
  notes?: string;
}

export interface WeekDay {
  dateStr: string;     // YYYY-MM-DD
  dayNumber: number;
  shortDate: string;   // e.g. "15-dic"
  dayName: string;     // e.g. "MARTES"
  year: number;
}

export interface CalendarWeek {
  index: number;
  startDate: string;   // YYYY-MM-DD (Tuesday)
  endDate: string;     // YYYY-MM-DD (Monday)
  label: string;       // e.g. "15 Dic - 21 Dic 2026"
  yearLabel: string;   // e.g. "2026" or "2026 / 2027"
  days: WeekDay[];
}

export interface ConflictSlot {
  venueId: string;
  venueName: string;
  cabinLabel: string;
  dateStr: string;
  bookings: Booking[];
}

export interface ImportSummary {
  fileName: string;
  totalRows: number;
  importedCount: number;
  autoAssignedCount: number;
  conflictAssignmentsCount: number;
  unmatchedCapacityCount: number;
  warnings: string[];
}

export interface AvailabilityRange {
  startCol: number;
  span: number;
  days: WeekDay[];
}

export interface AvailabilityCabinDetail {
  venueName: string;
  cabinLabel: string;
  paxCapacity: number;
  weekLabel: string;
  availableDays: WeekDay[];
  ranges: AvailabilityRange[];
}
