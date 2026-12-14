import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  HelpCircle,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  AvailabilityGrid,
  computeVenueWeekAvailability,
} from './components/AvailabilityGrid';
import { AvailabilityModal } from './components/AvailabilityModal';
import { BookingGrid } from './components/BookingGrid';
import { BookingModal } from './components/BookingModal';
import { ExcelGuideModal } from './components/ExcelGuideModal';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { MonthlyAvailabilityModal } from './components/MonthlyAvailabilityModal';
import { MonthlyDashboard } from './components/MonthlyDashboard';
import { SplashScreen } from './components/SplashScreen';
import { INITIAL_SAMPLE_BOOKINGS, VENUES, getVenueCabinCount } from './data/venues';
import {
  AvailabilityCabinDetail,
  Booking,
  ConflictSlot,
  ImportSummary,
} from './types/booking';
import { buildOccupancyIndex } from './utils/conflictDetector';
import {
  CALENDAR_END_DATE,
  CALENDAR_START_DATE,
  findWeekIndexForDate,
  generateCalendarWeeks,
} from './utils/dateUtils';
import { downloadExcelTemplate, parseBookingsFromExcel } from './utils/excelParser';
import { CabinPeriodAvailability, CalendarMonthDef } from './utils/monthlyAvailability';

const STORAGE_KEY = 'reservas_multisede_bookings_v3';

export default function App() {
  const weeks = useMemo(() => generateCalendarWeeks(), []);

  const [bookings, setBookings] = useState<Booking[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to sample bookings if storage is unavailable or corrupted
    }
    return INITIAL_SAMPLE_BOOKINGS;
  });

  const [activeView, setActiveView] = useState<'reservas' | 'ejecutivos'>('reservas');
  const [activeVenueId, setActiveVenueId] = useState<string>(VENUES[0].id);
  const [weekIndex, setWeekIndex] = useState<number>(0);

  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [selectedBookingConflict, setSelectedBookingConflict] = useState<boolean>(false);
  const [selectedConflict, setSelectedConflict] = useState<ConflictSlot | null>(null);
  const [selectedAvailability, setSelectedAvailability] =
    useState<AvailabilityCabinDetail | null>(null);
  const [selectedMonthlyCabin, setSelectedMonthlyCabin] = useState<{
    cabinData: CabinPeriodAvailability;
    focusedMonth?: CalendarMonthDef | null;
  } | null>(null);

  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [showExcelGuide, setShowExcelGuide] = useState<boolean>(false);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [showImportWarnings, setShowImportWarnings] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const handleSplashComplete = useCallback(() => setShowSplash(false), []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    } catch {
      // Ignore storage quota errors
    }
  }, [bookings]);

  const activeVenue = useMemo(
    () => VENUES.find((v) => v.id === activeVenueId) ?? VENUES[0],
    [activeVenueId]
  );

  const activeWeek = weeks[weekIndex] ?? weeks[0];
  const occupancyIndex = useMemo(() => buildOccupancyIndex(bookings), [bookings]);

  const venueCabinCount = getVenueCabinCount(activeVenue);
  const totalConflictsCount = occupancyIndex.conflicts.length;
  const availabilityStats = useMemo(
    () => computeVenueWeekAvailability(activeVenue, activeWeek, occupancyIndex),
    [activeVenue, activeWeek, occupancyIndex]
  );

  const handleFileImport = async (file: File) => {
    setImportError(null);
    setImportSummary(null);
    setShowImportWarnings(false);

    try {
      const result = await parseBookingsFromExcel(file);
      if (result.bookings.length === 0) {
        setImportError(
          result.summary.warnings[0] ??
            'No se encontraron reservas válidas. Verifica los nombres de las columnas.'
        );
        return;
      }

      setBookings(result.bookings);
      setImportSummary(result.summary);

      // Jump to the first imported booking visible in the calendar window
      const firstVisible =
        result.bookings.find(
          (b) => b.endDate >= CALENDAR_START_DATE && b.startDate <= CALENDAR_END_DATE
        ) ?? result.bookings[0];

      setActiveVenueId(firstVisible.venueId);
      const jumpDate =
        firstVisible.startDate < CALENDAR_START_DATE
          ? CALENDAR_START_DATE
          : firstVisible.startDate;
      setWeekIndex(findWeekIndexForDate(weeks, jumpDate));
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'No fue posible leer el archivo. Asegúrate de subir un .xlsx o .csv válido.'
      );
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileImport(file);
      e.target.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileImport(file);
    }
  };

  const handleJumpToDate = (dateValue: string) => {
    if (!dateValue) return;
    setWeekIndex(findWeekIndexForDate(weeks, dateValue));
  };

  const handleJumpToFirstConflict = () => {
    const firstConflict = occupancyIndex.conflicts[0];
    if (!firstConflict) return;
    setActiveVenueId(firstConflict.venueId);
    setWeekIndex(findWeekIndexForDate(weeks, firstConflict.dateStr));
  };

  const handleRestoreSample = () => {
    setBookings(INITIAL_SAMPLE_BOOKINGS);
    setImportSummary(null);
    setImportError(null);
    setActiveVenueId(VENUES[0].id);
    setWeekIndex(0);
  };

  const handleClearAll = () => {
    setBookings([]);
    setImportSummary(null);
    setImportError(null);
  };

  return (
    <div
      className="min-h-screen flex flex-col bg-[#F4F6F9] text-slate-900"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) {
          setIsDragging(false);
        }
      }}
      onDrop={handleDrop}
    >
      {/* Initial Splash Screen */}
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}

      {/* Hidden Excel/CSV file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Drag-and-drop overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/35 backdrop-blur-[2px] pointer-events-none">
          <div className="px-8 py-6 bg-white rounded-xl border-2 border-dashed border-emerald-600 shadow-xl text-center">
            <FileSpreadsheet className="w-10 h-10 text-emerald-700 mx-auto mb-2" />
            <p className="text-base font-bold text-slate-900">
              Suelta aquí tu archivo Excel (.xlsx o .csv)
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Las reservas se cargarán automáticamente en la agenda
            </p>
          </div>
        </div>
      )}

      {/* Top Header Bar */}
      <header className="bg-white border-b border-slate-200 no-print">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-800 shrink-0">
              <CalendarRange className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 leading-tight">
                SISTEMA DE RESERVAS - MULTI-SEDE
              </h1>
              <p className="text-xs font-medium text-slate-500 font-mono-tabular mt-0.5">
                15 Dic 2026 - 28 Jun 2027 · {bookings.length} reservas cargadas
              </p>
            </div>
          </div>

          {/* Main View Switcher */}
          <nav
            aria-label="Vistas principales"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setActiveView('reservas')}
              className={`px-3.5 py-1.5 text-xs sm:text-[13px] rounded-md transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 ${
                activeView === 'reservas'
                  ? 'bg-white text-slate-900 font-bold shadow-2xs'
                  : 'text-slate-600 font-medium hover:text-slate-900'
              }`}
            >
              Sistema de Reservas
            </button>
            <button
              type="button"
              onClick={() => setActiveView('ejecutivos')}
              className={`px-3.5 py-1.5 text-xs sm:text-[13px] rounded-md transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 ${
                activeView === 'ejecutivos'
                  ? 'bg-[#045D44] text-white font-bold shadow-2xs'
                  : 'text-slate-600 font-medium hover:text-slate-900'
              }`}
            >
              Dashboard para ejecutivos
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowExcelGuide(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-4 h-4 text-slate-500" />
              <span>Formato Excel</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-xs transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <Plus className="w-3.5 h-3.5 -ml-1 shrink-0" />
              <span>SUBIR ARCHIVO EXCEL (.xlsx / .csv)</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Import Feedback Banners */}
        {importError && (
          <div className="no-print flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{importError}</span>
            </div>
            <button
              type="button"
              onClick={() => setImportError(null)}
              className="p-1 rounded hover:bg-red-100 cursor-pointer"
              aria-label="Cerrar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {importSummary && (
          <div className="no-print px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>
                  Archivo <strong>{importSummary.fileName}</strong> cargado:{' '}
                  <strong>{importSummary.importedCount}</strong> reservas ubicadas
                  {importSummary.autoAssignedCount > 0 && (
                    <span>
                      {' '}
                      · <strong>{importSummary.autoAssignedCount}</strong> asignadas por PAX exacto
                    </span>
                  )}
                  {importSummary.conflictAssignmentsCount > 0 && (
                    <span className="text-red-700 font-semibold">
                      {' '}
                      · {importSummary.conflictAssignmentsCount} sin cabaña libre de su PAX (en
                      rojo)
                    </span>
                  )}
                  {importSummary.unmatchedCapacityCount > 0 && (
                    <span className="text-amber-800 font-semibold">
                      {' '}
                      · {importSummary.unmatchedCapacityCount} sin grupo PAX compatible en esa sede
                    </span>
                  )}
                  {importSummary.warnings.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowImportWarnings((prev) => !prev)}
                      className="ml-2 underline underline-offset-2 font-semibold text-amber-900 hover:text-amber-950 cursor-pointer"
                    >
                      {showImportWarnings
                        ? 'Ocultar detalle'
                        : `Ver ${importSummary.warnings.length} aviso(s)`}
                    </button>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setImportSummary(null);
                  setShowImportWarnings(false);
                }}
                className="p-1 rounded hover:bg-emerald-100 cursor-pointer"
                aria-label="Cerrar resumen de carga"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {showImportWarnings && importSummary.warnings.length > 0 && (
              <ul className="pl-6 pr-2 py-2 space-y-1 text-xs text-amber-950 bg-amber-50/90 border border-amber-200 rounded-md list-disc max-h-40 overflow-y-auto">
                {importSummary.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div key={activeView} className="animate-view-enter space-y-6">
          {activeView === 'ejecutivos' ? (
            <ExecutiveDashboard
              weeks={weeks}
              weekIndex={weekIndex}
              onChangeWeekIndex={setWeekIndex}
              occupancyIndex={occupancyIndex}
            />
          ) : (
            <>
            {/* Secondary Agenda Bar: Title + Week Navigation + Quick Date & Venue Selector */}
            <section className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-900">
              SISTEMA DE RESERVAS - AGENDA SEMANAL (MARTES A LUNES)
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Week Navigation Controls */}
              <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setWeekIndex((i) => Math.max(0, i - 1))}
                  disabled={weekIndex === 0}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 rounded-md hover:bg-white hover:shadow-2xs disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
                  title="Semana anterior"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Semana anterior</span>
                </button>

                <div className="px-2">
                  <select
                    aria-label="Seleccionar semana"
                    value={weekIndex}
                    onChange={(e) => setWeekIndex(Number(e.target.value))}
                    className="bg-transparent text-xs font-bold text-slate-900 font-mono-tabular focus:outline-none cursor-pointer py-1"
                  >
                    {weeks.map((w) => (
                      <option key={w.index} value={w.index}>
                        Semana: {w.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setWeekIndex((i) => Math.min(weeks.length - 1, i + 1))}
                  disabled={weekIndex === weeks.length - 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 rounded-md hover:bg-white hover:shadow-2xs disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
                  title="Semana siguiente"
                >
                  <span className="hidden sm:inline">Semana siguiente</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Quick Date Picker */}
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-600 hover:border-slate-300 transition-colors cursor-pointer">
                <CalendarDays className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="hidden md:inline font-medium">Ir a fecha:</span>
                <input
                  type="date"
                  min={CALENDAR_START_DATE}
                  max={CALENDAR_END_DATE}
                  value={activeWeek.startDate}
                  onChange={(e) => handleJumpToDate(e.target.value)}
                  className="font-mono-tabular text-xs font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
                />
              </label>

              {/* Quick Venue Dropdown */}
              <select
                aria-label="Selector rápido de sede"
                value={activeVenue.id}
                onChange={(e) => setActiveVenueId(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-pink-500/30 cursor-pointer"
              >
                {VENUES.map((v) => (
                  <option key={v.id} value={v.id}>
                    Sede: {v.summaryLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Horizontal Venue Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 pt-1">
            {VENUES.map((venue) => {
              const isActive = venue.id === activeVenue.id;
              const venueConflicts = occupancyIndex.conflictsByVenue.get(venue.id)?.length ?? 0;

              return (
                <button
                  key={venue.id}
                  type="button"
                  onClick={() => setActiveVenueId(venue.id)}
                  className={`relative px-3.5 py-2 text-xs sm:text-[13px] whitespace-nowrap shrink-0 rounded-t-lg transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white text-slate-900 font-bold border-t-2 border-t-[#E91E63] border-x border-slate-200 -mb-px z-10'
                      : 'text-slate-600 font-medium hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
                >
                  <span>{venue.name}</span>
                  {venueConflicts > 0 && (
                    <span className="ml-1.5 text-[11px] font-bold text-red-600 font-mono-tabular">
                      ({venueConflicts})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Empty State Notice (when user cleared all bookings) */}
          {bookings.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
              <span>
                La agenda está vacía. Sube un archivo Excel (.xlsx o .csv) o vuelve a cargar los
                datos de ejemplo.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer"
                >
                  Subir Excel
                </button>
                <button
                  type="button"
                  onClick={handleRestoreSample}
                  className="px-3 py-1.5 font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                >
                  Cargar ejemplo
                </button>
              </div>
            </div>
          )}

          {/* Main Weekly Grid */}
          <div key={`booking-${activeVenue.id}-${activeWeek.index}`} className="animate-content-swap">
            <BookingGrid
              venue={activeVenue}
              week={activeWeek}
              bookings={bookings}
              occupancyIndex={occupancyIndex}
              onSelectBooking={(booking, hasConflict) => {
                setSelectedConflict(null);
                setSelectedBooking(booking);
                setSelectedBookingConflict(hasConflict);
              }}
              onSelectConflict={(conflict) => {
                setSelectedBooking(null);
                setSelectedConflict(conflict);
              }}
            />
          </div>

          {/* Bottom Legend & Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            {/* Color Legend */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-700">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-sm bg-[#DCF5E3] border border-[#78C692] inline-block shrink-0" />
                <span>Reservado / Confirmada</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-sm bg-[#D8ECFA] border border-[#6EB4E4] inline-block shrink-0" />
                <span>Pre-reserva / Pendiente</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-sm bg-slate-200 border border-slate-400 inline-block shrink-0" />
                <span>Bloqueada / Otro</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-sm bg-red-600 border border-red-700 inline-block shrink-0" />
                <span className="font-semibold text-red-700">Alerta de Cruce (Rojo)</span>
              </div>
            </div>

            {/* Summary Box + Reset / Clear Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 font-mono-tabular">
                <span>
                  Total Cabañas: <strong className="text-slate-900">{venueCabinCount}</strong>
                </span>
                <span className="mx-2 text-slate-400">•</span>
                <span>
                  Reservas cargadas: <strong className="text-slate-900">{bookings.length}</strong>
                </span>
                <span className="mx-2 text-slate-400">•</span>
                {totalConflictsCount > 0 ? (
                  <button
                    type="button"
                    onClick={handleJumpToFirstConflict}
                    className="font-bold text-red-600 hover:text-red-700 underline underline-offset-2 cursor-pointer"
                    title="Ir al primer conflicto detectado"
                  >
                    Conflictos/Cruces: {totalConflictsCount}
                  </button>
                ) : (
                  <span>
                    Conflictos/Cruces: <strong className="text-slate-900">0</strong>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleRestoreSample}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                title="Restaurar datos ficticios de ejemplo"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                <span>Reiniciar ejemplo</span>
              </button>

              <button
                type="button"
                onClick={handleClearAll}
                disabled={bookings.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
                title="Borrar todas las reservas cargadas"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Borrar</span>
              </button>
            </div>
          </div>
        </section>

        {/* Second Section: Weekly Availability Grid */}
        <section className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-900">
                SISTEMA DE RESERVAS – AGENDA SEMANAL DISPONIBLES
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Días completamente libres en{' '}
                <strong className="text-slate-700">{activeVenue.name}</strong> · Semana:{' '}
                <span className="font-mono-tabular font-medium text-slate-700">
                  {activeWeek.label}
                </span>
              </p>
            </div>

            <div className="text-xs font-medium text-slate-600">
              Haz clic en cualquier cabaña o bloque verde para ver sus fechas exactas
            </div>
          </div>

          <div
            key={`avail-${activeVenue.id}-${activeWeek.index}`}
            className="animate-content-swap"
          >
            <AvailabilityGrid
              venue={activeVenue}
              week={activeWeek}
              occupancyIndex={occupancyIndex}
              onSelectCabinAvailability={(detail) => setSelectedAvailability(detail)}
            />
          </div>

          {/* Availability Legend & Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-700">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-sm bg-emerald-50 border border-emerald-400 inline-block shrink-0" />
                <span>Disponible (día libre sin reserva ni bloqueo)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-sm bg-slate-100 border border-slate-300 inline-block shrink-0" />
                <span>Ocupado / Bloqueado</span>
              </div>
            </div>

            <div className="px-3.5 py-2 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs font-medium text-slate-700 font-mono-tabular">
              <span>
                Cabañas con disponibilidad:{' '}
                <strong className="text-emerald-900">
                  {availabilityStats.cabinsWithAvailability} de {availabilityStats.totalCabins}
                </strong>
              </span>
              <span className="mx-2 text-slate-400">•</span>
              <span>
                Total días disponibles en la semana:{' '}
                <strong className="text-emerald-900">{availabilityStats.totalAvailableDays}</strong>
              </span>
            </div>
          </div>
        </section>

        {/* Third Section: Monthly Availability Dashboard per Venue */}
        <MonthlyDashboard
          venue={activeVenue}
          venues={VENUES}
          onSelectVenue={(venueId) => setActiveVenueId(venueId)}
          occupancyIndex={occupancyIndex}
          onSelectCabinMonth={(cabinData, focusedMonth) =>
            setSelectedMonthlyCabin({ cabinData, focusedMonth })
          }
        />
            </>
          )}
        </div>
      </main>

      {/* Modals */}
      <BookingModal
        booking={selectedBooking}
        conflict={selectedConflict}
        hasConflict={selectedBookingConflict}
        onClose={() => {
          setSelectedBooking(null);
          setSelectedConflict(null);
        }}
      />

      <AvailabilityModal
        detail={selectedAvailability}
        onClose={() => setSelectedAvailability(null)}
      />

      <MonthlyAvailabilityModal
        venueName={activeVenue.name}
        cabinData={selectedMonthlyCabin?.cabinData ?? null}
        focusedMonth={selectedMonthlyCabin?.focusedMonth ?? null}
        onClose={() => setSelectedMonthlyCabin(null)}
      />

      <ExcelGuideModal
        open={showExcelGuide}
        onClose={() => setShowExcelGuide(false)}
        onDownloadTemplate={() => downloadExcelTemplate(bookings)}
      />
    </div>
  );
}
