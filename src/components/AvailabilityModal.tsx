import { CalendarCheck2, CalendarDays, MapPin, Users, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AvailabilityCabinDetail } from '../types/booking';
import { parseDateParts } from '../utils/dateUtils';

interface AvailabilityModalProps {
  detail: AvailabilityCabinDetail | null;
  onClose: () => void;
}

function formatSlashDate(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

function formatDayNameTitle(dayName: string): string {
  const map: Record<string, string> = {
    MARTES: 'Martes',
    MIERCOLES: 'Miércoles',
    JUEVES: 'Jueves',
    VIERNES: 'Viernes',
    SABADO: 'Sábado',
    DOMINGO: 'Domingo',
    LUNES: 'Lunes',
  };
  return map[dayName] ?? dayName;
}

export function AvailabilityModal({ detail, onClose }: AvailabilityModalProps) {
  const totalFree = detail?.availableDays.length ?? 0;

  return (
    <AnimatePresence>
      {detail && (
        <motion.div
          key="availability-modal-backdrop"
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
            key="availability-modal-panel"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-emerald-50/70">
          <div className="flex items-center gap-2.5">
            <CalendarCheck2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <p className="text-xs font-medium text-emerald-800">
                Disponibilidad semanal · {detail.venueName}
              </p>
              <h3 className="text-lg font-bold text-slate-900 leading-tight mt-0.5">
                {detail.cabinLabel} (PAX {detail.paxCapacity})
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-emerald-100/70 transition-colors cursor-pointer"
            aria-label="Cerrar detalle de disponibilidad"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <MapPin className="w-3.5 h-3.5" />
                <span>Sede y cabaña</span>
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {detail.venueName} · {detail.cabinLabel}
              </p>
            </div>

            <div className="p-3 rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Users className="w-3.5 h-3.5" />
                <span>Capacidad</span>
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900 font-mono-tabular">
                {detail.paxCapacity} PAX
              </p>
            </div>

            <div className="p-3 rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Semana consultada</span>
              </div>
              <p className="mt-1 text-xs sm:text-sm font-semibold text-slate-900 font-mono-tabular">
                {detail.weekLabel}
              </p>
            </div>

            <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/60">
              <div className="flex items-center gap-1.5 text-xs text-emerald-800">
                <CalendarCheck2 className="w-3.5 h-3.5" />
                <span>Total días disponibles</span>
              </div>
              <p className="mt-1 text-sm font-bold text-emerald-900 font-mono-tabular">
                {totalFree} {totalFree === 1 ? 'día disponible' : 'días disponibles'}
              </p>
            </div>
          </div>

          {totalFree === 0 ? (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-600 text-center">
              Esta cabaña tiene los 7 días de la semana ocupados o bloqueados (0 días disponibles).
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 mb-2">
                  Rangos disponibles en la semana
                </h4>
                <div className="flex flex-wrap gap-2">
                  {detail.ranges.map((range, idx) => {
                    const first = formatSlashDate(range.days[0].dateStr);
                    const last = formatSlashDate(range.days[range.days.length - 1].dateStr);
                    const text = range.span === 1 ? first : `${first} al ${last}`;
                    return (
                      <div
                        key={idx}
                        className="px-3 py-1.5 rounded-md bg-emerald-50 border border-emerald-300 text-xs font-semibold text-emerald-900 font-mono-tabular"
                      >
                        {text} ({range.span} {range.span === 1 ? 'día' : 'días'})
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 mb-2">
                  Listado exacto de fechas disponibles
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detail.availableDays.map((day) => (
                    <div
                      key={day.dateStr}
                      className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/70 text-xs"
                    >
                      <span className="font-semibold text-slate-800">
                        {formatDayNameTitle(day.dayName)}
                      </span>
                      <span className="font-mono-tabular font-semibold text-emerald-800">
                        {formatSlashDate(day.dateStr)}
                      </span>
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
