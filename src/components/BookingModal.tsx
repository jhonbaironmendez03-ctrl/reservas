import { CalendarDays, AlertTriangle, Calendar, IdCard, Mail, MapPin, Phone, Users, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Booking, BookingStatus, ConflictSlot } from '../types/booking';
import { formatLongSpanishDate, getInclusiveDaysCount } from '../utils/dateUtils';

interface BookingModalProps {
  booking: Booking | null;
  conflict: ConflictSlot | null;
  hasConflict?: boolean;
  onClose: () => void;
}

const STATUS_META: Record<
  BookingStatus,
  { label: string; bgClass: string; textClass: string; borderClass: string }
> = {
  confirmada: {
    label: 'Reservado / Confirmada',
    bgClass: 'bg-[#DCF5E3]',
    textClass: 'text-[#14532D]',
    borderClass: 'border-[#78C692]',
  },
  pendiente: {
    label: 'Pre-reserva / Pendiente',
    bgClass: 'bg-[#D8ECFA]',
    textClass: 'text-[#0C4A6E]',
    borderClass: 'border-[#6EB4E4]',
  },
  bloqueada: {
    label: 'Bloqueada',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-300',
  },
};

export function BookingModal({ booking, conflict, hasConflict, onClose }: BookingModalProps) {
  const isOpen = Boolean(booking || conflict);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="booking-modal-backdrop"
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
            key="booking-modal-panel"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
        {/* Conflict Multi-Booking View */}
        {conflict ? (
          <div>
            <div className="flex items-start justify-between gap-4 px-5 py-4 bg-red-600 text-white">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <div>
                  <h3 className="text-base font-bold leading-tight">
                    Cruce de reservas detectado
                  </h3>
                  <p className="text-xs text-red-100 mt-0.5">
                    {conflict.venueName} · {conflict.cabinLabel} ·{' '}
                    {formatLongSpanishDate(conflict.dateStr)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-white/85 hover:text-white hover:bg-red-700 transition-colors cursor-pointer"
                aria-label="Cerrar ventana"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[70vh] overflow-y-auto">
              <p className="text-sm text-slate-600">
                Hay{' '}
                <span className="font-semibold text-red-700">
                  {conflict.bookings.length} reservas
                </span>{' '}
                coincidiendo en la misma cabaña para esta fecha (todas las unidades de esa capacidad
                quedaron ocupadas):
              </p>

              <div className="space-y-2.5">
                {conflict.bookings.map((item) => {
                  const meta = STATUS_META[item.status];
                  const totalDays = getInclusiveDaysCount(item.startDate, item.endDate);
                  const statusLabel = item.rawStatus ?? meta.label;
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {item.clientName}
                        </span>
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded border ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                        >
                          {statusLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-mono-tabular">
                        <span>Ingreso: {item.startDate}</span>
                        <span>Salida: {item.endDate}</span>
                        <span>
                          {totalDays} {totalDays === 1 ? 'día' : 'días'}
                        </span>
                        <span>PAX: {item.pax}</span>
                      </div>

                      {(item.identificationNumber || item.phone || item.email) && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-0.5 border-t border-slate-200/70">
                          {item.identificationNumber && (
                            <span className="font-mono-tabular">
                              ID: {item.identificationNumber}
                            </span>
                          )}
                          {item.phone && (
                            <span className="font-mono-tabular">Cel: {item.phone}</span>
                          )}
                          {item.email && <span>{item.email}</span>}
                        </div>
                      )}

                      {item.notes && (
                        <p className="text-xs text-slate-500 pt-0.5">{item.notes}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        ) : booking ? (
          /* Single Booking Detail View */
          <div>
            <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-slate-50/60">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {booking.venueName} · {booking.cabinLabel}
                  {booking.autoAssigned ? ' · Asignación automática' : ''}
                </p>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                  {booking.clientName}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                aria-label="Cerrar detalle"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {hasConflict && (
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>Esta reserva tiene al menos un día en cruce con otra reserva.</span>
                </div>
              )}

              {/* Guest Contact & ID Data */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                    <IdCard className="w-3.5 h-3.5" />
                    <span>Identificación</span>
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-slate-900 font-mono-tabular break-all">
                    {booking.identificationNumber || 'No registrado'}
                  </p>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                    <Phone className="w-3.5 h-3.5" />
                    <span>Celular</span>
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-slate-900 font-mono-tabular break-all">
                    {booking.phone || 'No registrado'}
                  </p>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Correo</span>
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-slate-900 break-all">
                    {booking.email || 'No registrado'}
                  </p>
                </div>
              </div>

              {/* Dates, Nights & PAX */}
              <div className="grid grid-cols-2 gap-3.5">
                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Fecha de ingreso</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 font-mono-tabular">
                    {formatLongSpanishDate(booking.startDate)}
                  </p>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Fecha de salida</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 font-mono-tabular">
                    {formatLongSpanishDate(booking.endDate)}
                  </p>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>Días (rango inclusive)</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 font-mono-tabular">
                    {getInclusiveDaysCount(booking.startDate, booking.endDate)}{' '}
                    {getInclusiveDaysCount(booking.startDate, booking.endDate) === 1
                      ? 'día'
                      : 'días'}
                  </p>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Users className="w-3.5 h-3.5" />
                    <span>Capacidad (tipo_sede_pax)</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 font-mono-tabular">
                    {booking.pax > 0 ? `${booking.pax} PAX` : 'No aplica'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {booking.venueName} — {booking.cabinLabel}
                  </span>
                </div>
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-md border ${
                    STATUS_META[booking.status].bgClass
                  } ${STATUS_META[booking.status].textClass} ${
                    STATUS_META[booking.status].borderClass
                  }`}
                >
                  Estado: {booking.rawStatus ?? STATUS_META[booking.status].label}
                </span>
              </div>

              {booking.notes && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                  <span className="font-semibold text-slate-800">Notas: </span>
                  {booking.notes}
                </div>
              )}
            </div>

            <div className="flex justify-end px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        ) : null}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
