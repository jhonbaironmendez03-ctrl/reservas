import * as XLSX from 'xlsx';
import { INITIAL_SAMPLE_BOOKINGS, VENUES } from '../data/venues';
import { Booking, BookingStatus, CabinGroup, ImportSummary, Venue } from '../types/booking';
import { diffDays, formatDateStr, getOccupiedDates } from './dateUtils';

const SPANISH_MONTH_MAP: Record<string, number> = {
  ene: 1, enero: 1, jan: 1,
  feb: 2, febrero: 2,
  mar: 3, marzo: 3,
  abr: 4, abril: 4, apr: 4,
  may: 5, mayo: 5,
  jun: 6, junio: 6,
  jul: 7, julio: 7,
  ago: 8, agosto: 8, aug: 8,
  sep: 9, sept: 9, septiembre: 9,
  oct: 10, octubre: 10,
  nov: 11, noviembre: 11,
  dic: 12, diciembre: 12, dec: 12,
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeColumnKey(value: string): string {
  return normalizeText(value).replace(/[\s_-]+/g, '_');
}

function matchVenue(rawVenue: string): Venue | null {
  const norm = normalizeText(rawVenue)
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return null;

  for (const venue of VENUES) {
    const vNorm = normalizeText(venue.name);
    if (norm === vNorm) {
      return venue;
    }
  }

  for (const venue of VENUES) {
    const vNorm = normalizeText(venue.name);
    if (norm.includes(vNorm) || vNorm.includes(norm)) {
      return venue;
    }
  }

  if (norm.includes('morros')) {
    return VENUES.find((v) => v.id === 'cartagena-morros') ?? null;
  }
  if (norm.includes('bocagrande') || norm.includes('boca grande')) {
    return VENUES.find((v) => v.id === 'cartagena-bocagrande') ?? null;
  }

  return null;
}

function normalizeCabinLabel(rawCabin: string, venue: Venue, expectedPax?: number): string | null {
  const norm = normalizeText(rawCabin);
  if (!norm) return null;
  const match = norm.match(/\d+/);
  if (!match) return null;

  const num = parseInt(match[0], 10);
  const expected = `Cab ${num}`;

  for (const group of venue.groups) {
    if (expectedPax && expectedPax > 0 && group.paxCapacity !== expectedPax) {
      continue;
    }
    const found = group.cabins.find((c) => c.label.toLowerCase() === expected.toLowerCase());
    if (found) return found.label;
  }

  return null;
}

/**
 * Extracts pure calendar date YYYY-MM-DD ignoring any time portion (HH:mm:ss).
 */
function parseExcelDateValue(raw: unknown, date1904 = false): string | null {
  if (raw === null || raw === undefined || raw === '') return null;

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const wholeSerial = Math.floor(raw);
    const parsed = XLSX.SSF.parse_date_code(wholeSerial, { date1904 });
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return formatDateStr(parsed.y, parsed.m, parsed.d);
    }
  }

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return formatDateStr(raw.getFullYear(), raw.getMonth() + 1, raw.getDate());
  }

  const str = String(raw).trim();
  if (!str) return null;

  // ISO format with or without time: "2026-12-15 06:00:00", "2026-12-15T06:00:00"
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return formatDateStr(year, month, day);
    }
  }

  // Strip time portion after space or T for DMY formats (e.g. "15/12/2026 06:00:00")
  const datePartOnly = str.split(/[\sT]+/)[0];

  const dmyMatch = datePartOnly.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10);
    let year = parseInt(dmyMatch[3], 10);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return formatDateStr(year, month, day);
    }
  }

  // Spanish text date: "15-dic-2026" or "15 dic 2026"
  const textMatch = normalizeText(str).match(
    /^(\d{1,2})[-\s/]+([a-z]+)(?:[-\s/]+(\d{2,4}))?/
  );
  if (textMatch) {
    const day = parseInt(textMatch[1], 10);
    const month = SPANISH_MONTH_MAP[textMatch[2]];
    let year = textMatch[3] ? parseInt(textMatch[3], 10) : month === 12 ? 2026 : 2027;
    if (year < 100) year += 2000;
    if (month && day >= 1 && day <= 31) {
      return formatDateStr(year, month, day);
    }
  }

  return null;
}

function formatRawStatusLabel(raw: string): string {
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (!clean) return 'Reservado';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function normalizeStatus(raw: unknown): { status: BookingStatus; rawStatus: string } {
  const rawStr = String(raw ?? '').trim();
  const norm = normalizeText(rawStr);

  if (!norm) {
    return { status: 'confirmada', rawStatus: 'Reservado' };
  }

  // Pre-reserva / Pendiente -> Amarillo/Naranja
  if (
    norm.includes('pre-reserva') ||
    norm.includes('prereserva') ||
    norm.includes('pre reserva') ||
    norm.includes('pend') ||
    norm.includes('espera') ||
    norm.includes('por conf') ||
    norm.includes('cotiz') ||
    norm.includes('wait')
  ) {
    return { status: 'pendiente', rawStatus: formatRawStatusLabel(rawStr) };
  }

  // Reservado / Confirmada -> Azul/Celeste
  if (
    norm.includes('reserv') ||
    norm.includes('confirm') ||
    norm.includes('aprob') ||
    norm.includes('pagad') ||
    norm.includes('efectiv')
  ) {
    return { status: 'confirmada', rawStatus: formatRawStatusLabel(rawStr) };
  }

  // Bloqueada / Mantenimiento / Cancelada / Otros -> Gris
  return { status: 'bloqueada', rawStatus: formatRawStatusLabel(rawStr) };
}

function getColumnValue(
  row: Record<string, unknown>,
  candidates: string[],
  allowSubstring = true
): unknown {
  const entries = Object.entries(row);

  for (const candidate of candidates) {
    const candKey = normalizeColumnKey(candidate);
    const found = entries.find(([key]) => normalizeColumnKey(key) === candKey);
    if (found && found[1] !== undefined && found[1] !== null && String(found[1]).trim() !== '') {
      return found[1];
    }
  }

  if (allowSubstring) {
    for (const candidate of candidates) {
      const candKey = normalizeColumnKey(candidate);
      const found = entries.find(([key]) => normalizeColumnKey(key).includes(candKey));
      if (found && found[1] !== undefined && found[1] !== null && String(found[1]).trim() !== '') {
        return found[1];
      }
    }
  }

  return undefined;
}

function parsePaxValue(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(raw);
  }
  const match = String(raw ?? '').match(/\d+/);
  if (!match) return 0;
  return parseInt(match[0], 10);
}

/**
 * Finds the cabin group in the venue matching requestedPax EXACTLY.
 * Never falls back to a different PAX capacity.
 */
function findExactCabinGroup(venue: Venue, requestedPax: number): CabinGroup | null {
  if (requestedPax > 0) {
    return venue.groups.find((g) => g.paxCapacity === requestedPax) ?? null;
  }
  if (venue.groups.length === 1) {
    return venue.groups[0];
  }
  return null;
}

interface ParsedRowDraft {
  rowNumber: number;
  venue: Venue;
  explicitCabin: string | null;
  startDate: string;
  endDate: string;
  clientName: string;
  pax: number;
  status: BookingStatus;
  rawStatus: string;
  identificationNumber?: string;
  phone?: string;
  email?: string;
  notes?: string;
}

export async function parseBookingsFromExcel(
  file: File
): Promise<{ bookings: Booking[]; summary: ImportSummary }> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    throw new Error('El archivo no contiene hojas de cálculo.');
  }

  const date1904 = Boolean(workbook.Workbook?.WBProps?.date1904);
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: true,
  });

  if (rows.length === 0) {
    throw new Error('La hoja del archivo está vacía.');
  }

  const drafts: ParsedRowDraft[] = [];
  const warnings: string[] = [];

  rows.forEach((row, idx) => {
    const rowNumber = idx + 2;

    const rawVenue = getColumnValue(row, [
      'nombre_sede',
      'sede',
      'ubicacion',
      'destino',
      'location',
    ]);
    // Match cabin column strictly by exact header name so other columns never trigger false overrides
    const rawCabin = getColumnValue(
      row,
      ['cabana', 'cabaña', 'numero_cabana', 'cabina', 'cabin'],
      false
    );
    const rawStart = getColumnValue(row, [
      'fecha_ingreso',
      'fecha ingreso',
      'fecha_inicio',
      'fecha inicio',
      'fechainicio',
      'inicio',
      'checkin',
      'check-in',
      'entrada',
      'start',
    ]);
    const rawEnd = getColumnValue(row, [
      'fecha_salida',
      'fecha salida',
      'fecha_fin',
      'fecha fin',
      'fechafin',
      'fin',
      'salida',
      'checkout',
      'check-out',
      'end',
    ]);
    const rawClient = getColumnValue(row, [
      'nombre_completo',
      'nombre completo',
      'cliente',
      'huesped',
      'nombre',
      'titular',
      'client',
      'guest',
    ]);
    const rawIdNumber = getColumnValue(row, [
      'numero_identificacion',
      'numero identificacion',
      'identificacion',
      'documento',
      'cedula',
      'dni',
    ]);
    const rawPhone = getColumnValue(row, ['celular', 'telefono', 'movil', 'whatsapp', 'phone']);
    const rawEmail = getColumnValue(row, ['correo', 'email', 'e-mail', 'mail']);
    const rawPax = getColumnValue(row, [
      'tipo_sede_pax',
      'tipo sede pax',
      'pax',
      'personas',
      'huespedes',
      'capacidad',
      'guests',
    ]);
    const rawStatus = getColumnValue(row, ['estado', 'status', 'situacion']);
    const rawNotes = getColumnValue(row, ['notas', 'nota', 'observaciones', 'comentarios', 'notes']);

    if (!rawVenue && !rawStart && !rawClient && !rawIdNumber) {
      return; // Skip blank trailing lines
    }

    const venue = matchVenue(String(rawVenue ?? ''));
    if (!venue) {
      warnings.push(`Fila ${rowNumber}: Sede no reconocida ("${String(rawVenue ?? '')}").`);
      return;
    }

    const startDate = parseExcelDateValue(rawStart, date1904);
    if (!startDate) {
      warnings.push(`Fila ${rowNumber}: fecha_ingreso inválida ("${String(rawStart ?? '')}").`);
      return;
    }

    let endDate = parseExcelDateValue(rawEnd, date1904);
    if (!endDate) {
      endDate = startDate;
    }
    if (endDate < startDate) {
      warnings.push(
        `Fila ${rowNumber}: fecha_salida (${endDate}) es anterior a fecha_ingreso (${startDate}).`
      );
      return;
    }
    if (diffDays(startDate, endDate) > 730) {
      warnings.push(
        `Fila ${rowNumber}: Rango de fechas demasiado largo (${startDate} a ${endDate}).`
      );
      return;
    }

    const pax = parsePaxValue(rawPax);
    const explicitCabin = rawCabin ? normalizeCabinLabel(String(rawCabin), venue, pax) : null;
    if (rawCabin && !explicitCabin) {
      warnings.push(
        `Fila ${rowNumber}: Cabaña "${String(rawCabin)}" no coincide con PAX ${pax} en ${venue.name}; se asignará por capacidad exacta.`
      );
    }

    const { status, rawStatus: normalizedRawStatus } = normalizeStatus(rawStatus);
    const clientName =
      String(rawClient ?? '').trim() ||
      (status === 'bloqueada' ? 'Bloqueado / Mantenimiento' : 'Sin nombre');

    drafts.push({
      rowNumber,
      venue,
      explicitCabin,
      startDate,
      endDate,
      clientName,
      pax,
      status,
      rawStatus: normalizedRawStatus,
      identificationNumber: rawIdNumber ? String(rawIdNumber).trim() : undefined,
      phone: rawPhone ? String(rawPhone).trim() : undefined,
      email: rawEmail ? String(rawEmail).trim() : undefined,
      notes: rawNotes ? String(rawNotes).trim() : undefined,
    });
  });

  // Sort chronologically by startDate (then shorter endDate, then original row) for optimal interval packing
  drafts.sort(
    (a, b) =>
      a.startDate.localeCompare(b.startDate) ||
      a.endDate.localeCompare(b.endDate) ||
      a.rowNumber - b.rowNumber
  );

  // Track occupied dates per cabin during assignment: key = `${venueId}::${cabinLabel}`
  const cabinOccupancy = new Map<string, Set<string>>();
  const bookings: Booking[] = [];
  let autoAssignedCount = 0;
  let conflictAssignmentsCount = 0;
  let unmatchedCapacityCount = 0;

  for (const draft of drafts) {
    const occupiedDates = getOccupiedDates({
      startDate: draft.startDate,
      endDate: draft.endDate,
    });

    let assignedCabinLabel = draft.explicitCabin;
    let wasAutoAssigned = false;
    let finalPax = draft.pax;

    if (!assignedCabinLabel) {
      const exactGroup = findExactCabinGroup(draft.venue, draft.pax);

      if (!exactGroup) {
        unmatchedCapacityCount += 1;
        const availablePaxes = draft.venue.groups.map((g) => `PAX ${g.paxCapacity}`).join(', ');
        warnings.push(
          `Fila ${draft.rowNumber} (${draft.clientName}): ${draft.venue.name} no tiene cabañas de PAX ${draft.pax} (solo dispone de ${availablePaxes}). No se reasignó a otro PAX.`
        );
        continue;
      }

      wasAutoAssigned = true;
      autoAssignedCount += 1;
      finalPax = exactGroup.paxCapacity;

      // Search ONLY cabins within the exact PAX group for full availability across ALL inclusive dates
      let selectedCabin: string | null = null;
      let fallbackCabin = exactGroup.cabins[0].label;
      let minOverlapCount = Number.POSITIVE_INFINITY;

      for (const cabin of exactGroup.cabins) {
        const key = `${draft.venue.id}::${cabin.label}`;
        const existingSet = cabinOccupancy.get(key);

        if (!existingSet) {
          selectedCabin = cabin.label;
          minOverlapCount = 0;
          break;
        }

        let overlapCount = 0;
        for (const d of occupiedDates) {
          if (existingSet.has(d)) {
            overlapCount += 1;
          }
        }

        if (overlapCount === 0) {
          selectedCabin = cabin.label;
          minOverlapCount = 0;
          break;
        }

        if (overlapCount < minOverlapCount) {
          minOverlapCount = overlapCount;
          fallbackCabin = cabin.label;
        }
      }

      if (selectedCabin) {
        assignedCabinLabel = selectedCabin;
      } else {
        // Genuine capacity shortage: ALL cabins of this exact PAX in this venue have overlapping dates
        assignedCabinLabel = fallbackCabin;
        conflictAssignmentsCount += 1;
        warnings.push(
          `Fila ${draft.rowNumber} (${draft.clientName}): Sin disponibilidad en ${draft.venue.name} PAX ${exactGroup.paxCapacity} del ${draft.startDate} al ${draft.endDate}. Marcada como cruce en ${fallbackCabin}.`
        );
      }
    }

    // Record this booking's inclusive dates in cabinOccupancy
    const occKey = `${draft.venue.id}::${assignedCabinLabel}`;
    const set = cabinOccupancy.get(occKey) ?? new Set<string>();
    for (const d of occupiedDates) {
      set.add(d);
    }
    cabinOccupancy.set(occKey, set);

    bookings.push({
      id: `excel-${draft.rowNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      venueId: draft.venue.id,
      venueName: draft.venue.name,
      cabinLabel: assignedCabinLabel,
      startDate: draft.startDate,
      endDate: draft.endDate,
      clientName: draft.clientName,
      pax: finalPax > 0 ? finalPax : draft.venue.groups[0].paxCapacity,
      status: draft.status,
      rawStatus: draft.rawStatus,
      identificationNumber: draft.identificationNumber,
      phone: draft.phone,
      email: draft.email,
      autoAssigned: wasAutoAssigned,
      notes: draft.notes,
    });
  }

  return {
    bookings,
    summary: {
      fileName: file.name,
      totalRows: rows.length,
      importedCount: bookings.length,
      autoAssignedCount,
      conflictAssignmentsCount,
      unmatchedCapacityCount,
      warnings,
    },
  };
}

export function downloadExcelTemplate(currentBookings?: Booking[]): void {
  const source =
    currentBookings && currentBookings.length > 0 ? currentBookings : INITIAL_SAMPLE_BOOKINGS;

  const statusFallbackMap: Record<BookingStatus, string> = {
    confirmada: 'reservado',
    pendiente: 'pre-reserva',
    bloqueada: 'bloqueada',
  };

  const rows = source.map((b) => ({
    numero_identificacion: b.identificationNumber ?? '',
    nombre_completo: b.clientName,
    celular: b.phone ?? '',
    correo: b.email ?? '',
    fecha_ingreso: `${b.startDate} 15:00:00`,
    fecha_salida: `${b.endDate} 13:00:00`,
    nombre_sede: b.venueName.toUpperCase(),
    tipo_sede_pax: b.pax,
    estado: (b.rawStatus ?? statusFallbackMap[b.status]).toLowerCase(),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 22 },
    { wch: 26 },
    { wch: 16 },
    { wch: 28 },
    { wch: 20 },
    { wch: 20 },
    { wch: 22 },
    { wch: 14 },
    { wch: 14 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Reservas');
  XLSX.writeFile(workbook, 'plantilla_base_reservas.xlsx');
}
