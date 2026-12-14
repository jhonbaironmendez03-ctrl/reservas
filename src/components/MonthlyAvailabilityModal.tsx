import { CalendarCheck2, CalendarDays, MapPin, Users, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CALENDAR_MONTHS,
  CabinPeriodAvailability,
  CalendarMonthDef,
  formatSlashDate,
  formatWeekdayAndSlashDate,
} from '../utils/monthlyAvailability';

interface MonthlyAvailabilityModalProps {
  venueName: string;
  cabinData: CabinPeriodAvailability | null;
  focusedMonth?: CalendarMonthDef | null;
  onClose: () => void;
}

export function MonthlyAvailabilityModal({
  venueName,
  cabinData,
  focusedMonth,
  onClose,
}: MonthlyAvailabilityModalProps) {
  const targetMonth = focusedMonth ?? null;
  const activePeriod = targetMonth ?? cabinData?.period ?? CALENDAR_MONTHS[0];

  const filteredFreeDates = cabinData
    ? targetMonth
      ? cabinData.freeDates.filter(
          (d) => d >= targetMonth.startDate && d <= targetMonth.endDate
        )
      : cabinData.freeDates
    : [];

  const totalPossible = activePeriod.totalDays;
  const totalFree = filteredFreeDates.length;
  const percentage = totalPossible > 0 ? Math.round((totalFree / totalPossible) * 100) : 0;

  // Group dates by month when displaying the full multi-month summary
  const isMultiMonth = activePeriod.id === 'all';
  const datesByMonth = isMultiMonth
    ? CALENDAR_MONTHS.map((m) => ({
        month: m,
        dates: filteredFreeDates.filter((d) => d >= m.startDate && d <= m.endDate),
      }))
    : [];

  return (
    <AnimatePresence>
      {cabinData && (
        <motion.div
          key="monthly-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            key="monthly-modal-panel"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-emerald-50/70">
          <div className="flex items-center gap-2.5">
            <CalendarCheck2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <p className="text-xs font-medium text-emerald-800">
                Disponibilidad mensual · {venueName}
              </p>
              <h3 className="text-lg font-bold text-slate-900 leading-tight mt-0.5">
                {cabinData.cabin.label} (PAX {cabinData.cabin.paxCapacity})
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-emerald-100/70 transition-colors cursor-pointer"
            aria-label="Cerrar detalle mensual"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <MapPin className="w-3.5 h-3.5" />
                <span>Sede / Cabaña</span>
              </div>
              <p className="mt-1 text-xs sm:text-sm font-semibold text-slate-900">
                {venueName} · {cabinData.cabin.label}
              </p>
            </div>

            <div className="p-3 rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Users className="w-3.5 h-3.5" />
                <span>Capacidad</span>
              </div>
              <p className="mt-1 text-xs sm:text-sm font-semibold text-slate-900 font-mono-tabular">
                {cabinData.cabin.paxCapacity} PAX
              </p>
            </div>

            <div className="p-3 rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Periodo</span>
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-900">
                {activePeriod.label}
              </p>
            </div>

            <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/70">
              <div className="flex items-center gap-1.5 text-xs text-emerald-800">
                <CalendarCheck2 className="w-3.5 h-3.5" />
                <span>Disponibilidad</span>
              </div>
              <p className="mt-1 text-xs sm:text-sm font-bold text-emerald-900 font-mono-tabular">
                {totalFree} de {totalPossible} días ({percentage}%)
              </p>
            </div>
          </div>

          {totalFree === 0 ? (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-600 text-center">
              Esta cabaña no tiene días disponibles en {activePeriod.label}.
            </div>
          ) : isMultiMonth ? (
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Fechas disponibles por mes
              </h4>
              {datesByMonth.map(({ month, dates }) => (
                <div
                  key={month.id}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900">{month.label}</span>
                    <span className="font-mono-tabular font-semibold text-emerald-800">
                      {dates.length} de {month.totalDays} días libres
                    </span>
                  </div>
                  {dates.length === 0 ? (
                    <p className="text-xs text-slate-500">Sin días disponibles este mes.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {dates.map((d) => (
                        <span
                          key={d}
                          className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-900 font-mono-tabular"
                        >
                          {formatSlashDate(d)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {cabinData.weekSlices.length > 0 && !targetMonth && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 mb-2">
                    Desglose por semanas dentro del mes
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {cabinData.weekSlices.map((slice, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-xs font-mono-tabular"
                      >
                        <span className="font-semibold text-slate-700">{slice.label}: </span>
                        <span
                          className={
                            slice.freeDays > 0
                              ? 'font-bold text-emerald-700'
                              : 'font-medium text-slate-400'
                          }
                        >
                          {slice.freeDays}/{slice.totalDays} días libres
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 mb-2">
                  Listado exacto de fechas disponibles ({totalFree})
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filteredFreeDates.map((dateStr) => (
                    <div
                      key={dateStr}
                      className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 text-xs font-medium text-emerald-950 font-mono-tabular text-center"
                    >
                      {formatWeekdayAndSlashDate(dateStr)}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end px-5 py-3 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
