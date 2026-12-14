import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, ChevronLeft, ChevronRight, Copy, Loader2, Printer } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarWeek } from '../types/booking';
import { OccupancyIndex } from '../utils/conflictDetector';
import {
  buildExecutivePlainTextSummary,
  computeExecutiveDashboard,
  formatExecutiveCompactRange,
  formatExecutiveWeekTitle,
  formatTodaySpanishShort,
} from '../utils/executiveAnalytics';
import { exportExecutiveDashboardPdf } from '../utils/executivePdfExport';

interface ExecutiveDashboardProps {
  weeks: CalendarWeek[];
  weekIndex: number;
  onChangeWeekIndex: (nextIndex: number) => void;
  occupancyIndex: OccupancyIndex;
}

function getBarColorClass(percentage: number): string {
  if (percentage >= 50) return 'bg-[#15803D]';
  if (percentage >= 25) return 'bg-[#D97706]';
  return 'bg-[#DC2626]';
}

function getMatrixCellClasses(percentage: number): string {
  if (percentage >= 50) {
    return 'bg-[#C8E6C9] text-[#14532D] border border-[#A7D7A9]';
  }
  if (percentage >= 25) {
    return 'bg-[#FDE68A] text-[#78350F] border border-[#FCD34D]';
  }
  return 'bg-[#FECACA] text-[#7F1D1D] border border-[#FCA5A5]';
}

function getBadgeClasses(percentage: number): string {
  if (percentage >= 50) {
    return 'bg-[#DCF5E3] text-[#14532D] border border-[#A7D7A9]';
  }
  if (percentage >= 25) {
    return 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]';
  }
  return 'bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]';
}

export function ExecutiveDashboard({
  weeks,
  weekIndex,
  onChangeWeekIndex,
  occupancyIndex,
}: ExecutiveDashboardProps) {
  const [copied, setCopied] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [downloadedFileName, setDownloadedFileName] = useState<string | null>(null);
  const pdfTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pdfTimerRef.current !== null) {
        window.clearTimeout(pdfTimerRef.current);
      }
    };
  }, []);

  const data = useMemo(
    () => computeExecutiveDashboard(weeks, weekIndex, occupancyIndex),
    [weeks, weekIndex, occupancyIndex]
  );

  const maxPaxFreeDays = useMemo(
    () => Math.max(1, ...data.paxBreakdown.map((p) => p.freeDays)),
    [data.paxBreakdown]
  );

  const updatedToday = useMemo(() => formatTodaySpanishShort(), []);

  const handleCopySummary = async () => {
    const text = buildExecutivePlainTextSummary(data);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback copy method if clipboard API is restricted
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadPdf = async () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    setDownloadedFileName(null);
    if (pdfTimerRef.current !== null) {
      window.clearTimeout(pdfTimerRef.current);
    }

    try {
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      const fileName = exportExecutiveDashboardPdf(data);
      setDownloadedFileName(fileName);
      pdfTimerRef.current = window.setTimeout(() => {
        setDownloadedFileName(null);
      }, 3200);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const secondLowest = data.lowestVenues[1];
  const lowSubtitle =
    secondLowest && data.lowestVenues[0].venue.id !== secondLowest.venue.id
      ? `y ${secondLowest.venue.name} · ${data.lowestVenues[0].percentage}% libre`
      : `${data.lowestVenues[0].percentage}% libre en esta semana`;

  const criticalCount = data.rankedVenues.filter((v) => v.percentage < 25).length;

  return (
    <div className="space-y-5 pb-6 executive-print-root">
      {/* Green Header Banner */}
      <section className="rounded-xl bg-[#045D44] text-white px-5 py-5 sm:px-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight leading-tight">
              Disponibilidad semanal de sedes
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100 mt-1">
              {formatExecutiveWeekTitle(data.activeWeek)} · Actualizado al {updatedToday}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print">
            {/* Compact Week Switcher inside Executive View */}
            <div className="inline-flex items-center bg-emerald-950/35 border border-white/25 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => onChangeWeekIndex(Math.max(0, weekIndex - 1))}
                disabled={weekIndex === 0}
                className="p-1.5 rounded-md text-white hover:bg-white/15 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Semana anterior"
                aria-label="Semana anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                aria-label="Seleccionar semana en vista ejecutiva"
                value={weekIndex}
                onChange={(e) => onChangeWeekIndex(Number(e.target.value))}
                className="bg-transparent text-xs font-semibold text-white font-mono-tabular px-2 py-1 focus:outline-none cursor-pointer"
              >
                {weeks.map((w) => (
                  <option key={w.index} value={w.index} className="text-slate-900">
                    {w.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onChangeWeekIndex(Math.min(weeks.length - 1, weekIndex + 1))}
                disabled={weekIndex === weeks.length - 1}
                className="p-1.5 rounded-md text-white hover:bg-white/15 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Semana siguiente"
                aria-label="Semana siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-emerald-950 bg-white hover:bg-emerald-50 disabled:opacity-90 rounded-lg transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              {isGeneratingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-800" />
                  <span>Generando PDF...</span>
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4" />
                  <span>Descargar PDF</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-900/45 hover:bg-emerald-900/70 border border-white/45 rounded-lg transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-200" />
                  <span>¡Resumen copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar resumen</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      <div key={weekIndex} className="space-y-5 animate-content-swap">

      {/* Guide Strip ("Cómo leerlo") */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-1 text-xs font-medium text-slate-700">
        <span className="font-semibold text-slate-600">Cómo leerlo:</span>
        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-[#C8E6C9] border border-[#81C784] inline-block shrink-0" />
          <span>Mucho libre (50% o más)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-[#FDE68A] border border-[#FBBF24] inline-block shrink-0" />
          <span>Poco libre (25% a 49%)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-[#FECACA] border border-[#F87171] inline-block shrink-0" />
          <span>Casi llena (menos de 25%)</span>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-1.5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
          <p className="text-xs font-medium text-slate-500">Días libres en toda la red</p>
          <p className="text-3xl font-bold text-slate-900 font-mono-tabular leading-none pt-1">
            {data.totalFreeDays}
          </p>
          <p className="text-xs text-slate-500 pt-1">
            de {data.totalNetworkDays} días-cabaña de la semana
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-1.5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
          <p className="text-xs font-medium text-slate-500">Disponibilidad de la red</p>
          <p className="text-3xl font-bold text-slate-900 font-mono-tabular leading-none pt-1">
            {data.networkPercentage}%
          </p>
          <p className="text-xs text-slate-500 pt-1">de todas las cabañas están libres</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-1.5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
          <p className="text-xs font-medium text-slate-500">Sede con más libre</p>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight pt-1 truncate">
            {data.topVenue.venue.name}
          </p>
          <p className="text-xs text-slate-500 pt-1">
            {data.topVenue.percentage}% libre · hay que vender aquí
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-1.5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
          <p className="text-xs font-medium text-slate-500">Sedes casi llenas</p>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight pt-1 truncate">
            {criticalCount > 0 ? data.lowestVenues[0].venue.name : 'Ninguna crítica'}
          </p>
          <p className="text-xs text-slate-500 pt-1">
            {criticalCount > 0
              ? lowSubtitle
              : `Menor ocupación: ${data.lowestVenues[0].venue.name} (${data.lowestVenues[0].percentage}% libre)`}
          </p>
        </div>
      </div>

      {/* Two-Column Section: Venue Ranking & Cabin Capacity Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left: Where is more space to sell? */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              ¿Dónde hay más espacio para vender?
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Porcentaje libre de cada sede esta semana, de mayor a menor.
            </p>

            <div className="mt-4 space-y-3">
              {data.rankedVenues.map((item) => (
                <div
                  key={item.venue.id}
                  className="grid grid-cols-[150px_minmax(0,1fr)_44px] items-center gap-3 text-xs"
                >
                  <span className="font-medium text-slate-800 truncate">{item.venue.name}</span>
                  <div className="h-3.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full animate-bar-grow ${getBarColorClass(
                        item.percentage
                      )}`}
                      style={{ width: `${Math.max(item.percentage > 0 ? 4 : 0, item.percentage)}%` }}
                    />
                  </div>
                  <span className="text-right font-bold text-slate-900 font-mono-tabular">
                    {item.percentage}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right: What cabin sizes are free? */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              ¿Qué tamaño de cabaña hay libre?
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Días libres esta semana según capacidad.
            </p>

            <div className="mt-4 space-y-3.5">
              {data.paxBreakdown.map((paxItem) => {
                const widthPct =
                  paxItem.freeDays > 0
                    ? Math.max(6, Math.round((paxItem.freeDays / maxPaxFreeDays) * 100))
                    : 0;

                return (
                  <div
                    key={paxItem.paxCapacity}
                    className="grid grid-cols-[110px_minmax(0,1fr)_40px] items-center gap-3 text-xs"
                  >
                    <span className="font-medium text-slate-800">
                      {paxItem.paxCapacity} personas
                    </span>
                    <div className="h-3.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#045D44] animate-bar-grow"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="text-right font-bold text-slate-900 font-mono-tabular">
                      {paxItem.freeDays}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {data.bestLargeGroupPax && (
            <p className="mt-5 pt-3 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
              <strong className="text-slate-900">Para grupos grandes:</strong> las cabañas de{' '}
              {data.bestLargeGroupPax.paxCapacity} personas son las que más días libres tienen esta
              semana ({data.bestLargeGroupPax.freeDays} días libres en total).
            </p>
          )}
        </section>
      </div>

      {/* 6-Week Availability Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            ¿Cuándo hay huecos? Próximas {data.matrixWeeks.length} semanas
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Cada cuadro muestra el porcentaje libre de la sede en esa semana.
          </p>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[780px] border-separate border-spacing-y-2 border-spacing-x-1.5 text-xs">
            <thead>
              <tr>
                <th className="text-left font-medium text-slate-500 px-2 py-1 w-[170px]" />
                {data.matrixWeeks.map((w) => (
                  <th
                    key={w.index}
                    className="text-center font-semibold text-slate-600 font-mono-tabular px-2 py-1"
                  >
                    {formatExecutiveCompactRange(w)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.matrixRows.map((row) => (
                <tr key={row.venue.id}>
                  <td className="font-semibold text-slate-800 px-2 py-1 whitespace-nowrap">
                    {row.venue.name}
                  </td>
                  {row.cells.map((cell) => (
                    <td key={cell.weekIndex} className="p-0">
                      <div
                        className={`px-2 py-2 rounded-md text-center font-bold font-mono-tabular transition-transform duration-150 hover:scale-[1.03] ${getMatrixCellClasses(
                          cell.percentage
                        )}`}
                        title={`${row.venue.name}: ${cell.freeDays} de ${cell.totalDays} días libres (${cell.percentage}%)`}
                      >
                        {cell.percentage}%
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* What to sell this week */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Qué vender esta semana ({formatExecutiveCompactRange(data.activeWeek)})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Fechas y cabañas libres de cada sede, en palabras simples.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {data.rankedVenues.map((item) => (
            <div
              key={item.venue.id}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 flex flex-col justify-between space-y-2.5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 leading-tight">
                    {item.venue.name}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold font-mono-tabular whitespace-nowrap shrink-0 ${getBadgeClasses(
                      item.percentage
                    )}`}
                  >
                    {item.percentage}% libre
                  </span>
                </div>

                <div className="space-y-1 text-xs text-slate-700 leading-relaxed">
                  {item.lines.map((line, idx) => (
                    <p key={idx}>{line}</p>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      </div>

      <p className="text-center text-xs text-slate-500">
        Datos calculados en tiempo real según las reservas cargadas en el Sistema de Reservas.
      </p>

      {/* Discreet PDF Downloaded Toast */}
      <AnimatePresence>
        {downloadedFileName && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 no-print flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white shadow-lg border border-slate-700 text-xs sm:text-sm"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <p className="font-semibold leading-tight">PDF descargado</p>
              <p className="text-[11px] text-slate-300 font-mono-tabular leading-tight mt-0.5">
                {downloadedFileName}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
