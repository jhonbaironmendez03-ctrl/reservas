import { Download, FileSpreadsheet, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface ExcelGuideModalProps {
  open: boolean;
  onClose: () => void;
  onDownloadTemplate: () => void;
}

export function ExcelGuideModal({ open, onClose, onDownloadTemplate }: ExcelGuideModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="excel-guide-backdrop"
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
            key="excel-guide-panel"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-bold text-slate-900">
              Estructura automática de tu archivo Excel (.xlsx / .csv)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
            aria-label="Cerrar guía"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-sm text-slate-700">
          <p className="text-slate-600">
            El sistema lee directamente las columnas de tu base de datos sin necesidad de cambiar
            los encabezados ni quitar la hora de las fechas:
          </p>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-800 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 font-semibold">Columna</th>
                  <th className="px-3 py-2 font-semibold">Ejemplo</th>
                  <th className="px-3 py-2 font-semibold">Cómo se procesa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">
                    numero_identificacion
                  </td>
                  <td className="px-3 py-2 font-mono-tabular">1088234510</td>
                  <td className="px-3 py-2 text-slate-600">Se muestra en el detalle al hacer clic.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">
                    nombre_completo
                  </td>
                  <td className="px-3 py-2">Juan Pérez</td>
                  <td className="px-3 py-2 text-slate-600">Nombre visible en el bloque de la agenda.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">
                    celular
                  </td>
                  <td className="px-3 py-2 font-mono-tabular">3104567890</td>
                  <td className="px-3 py-2 text-slate-600">Dato de contacto en el detalle.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">
                    correo
                  </td>
                  <td className="px-3 py-2">juan@correo.com</td>
                  <td className="px-3 py-2 text-slate-600">Correo electrónico en el detalle.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">
                    fecha_ingreso
                  </td>
                  <td className="px-3 py-2 font-mono-tabular">2026-12-15 06:00:00</td>
                  <td className="px-3 py-2 text-slate-600">
                    Ignora la hora y toma la fecha exacta de calendario.
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">
                    fecha_salida
                  </td>
                  <td className="px-3 py-2 font-mono-tabular">2026-12-20 17:00:00</td>
                  <td className="px-3 py-2 text-slate-600">
                    Ignora la hora. Tanto el día de ingreso como el de salida se pintan completos
                    (rango inclusive).
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">
                    nombre_sede
                  </td>
                  <td className="px-3 py-2 font-mono-tabular">CALIMA</td>
                  <td className="px-3 py-2 text-slate-600">
                    Acepta mayúsculas, minúsculas o espacios extra.
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">
                    tipo_sede_pax
                  </td>
                  <td className="px-3 py-2 font-mono-tabular">4</td>
                  <td className="px-3 py-2 text-slate-600">
                    Asigna automáticamente la primera cabaña libre de esa capacidad (2, 3, 4, 6, 8 o
                    9).
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">
                    estado
                  </td>
                  <td className="px-3 py-2">reservado / pre-reserva</td>
                  <td className="px-3 py-2 text-slate-600">
                    <strong>reservado</strong> (verde claro), <strong>pre-reserva</strong> (azul
                    celeste), <strong>bloqueada</strong> u otros (gris).
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
            <p>
              <strong className="text-slate-900">Asignación automática y cruces:</strong> Como tu
              archivo no incluye número de cabaña, el sistema busca la primera cabaña libre de ese{' '}
              <strong>tipo_sede_pax</strong>. Si todas están ocupadas en esas fechas, ubica la
              reserva dentro del grupo y pinta en rojo brillante{' '}
              <strong>&quot;Cruce de reservas&quot;</strong> para que nunca se pierda ninguna fila.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={onDownloadTemplate}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar plantilla con estas 9 columnas (.xlsx)
          </button>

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
