import { Fragment, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  CalendarCheck2,
  EyeOff,
  Layers,
  Percent,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import { Venue } from '../types/booking';
import { OccupancyIndex } from '../utils/conflictDetector';
import {
  CALENDAR_MONTHS,
  CabinPeriodAvailability,
  CalendarMonthDef,
  FULL_PERIOD_DEF,
  computeVenueMonthlyDashboard,
  formatSlashDate,
} from '../utils/monthlyAvailability';

interface MonthlyDashboardProps {
  venue: Venue;
  venues: Venue[];
  onSelectVenue: (venueId: string) => void;
  occupancyIndex: OccupancyIndex;
  onSelectCabinMonth: (
    cabinData: CabinPeriodAvailability,
    focusedMonth?: CalendarMonthDef | null
  ) => void;
}

export function MonthlyDashboard({
  venue,
  venues,
  onSelectVenue,
  occupancyIndex,
  onSelectCabinMonth,
}: MonthlyDashboardProps) {
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(CALENDAR_MONTHS[0].id);
  const [generatedConfig, setGeneratedConfig] = useState<{
    venueId: string;
    periodId: string;
  } | null>(null);
  const [refreshSeed, setRefreshSeed] = useState<number>(0);

  const selectedPeriod = useMemo(
    () =>
      selectedPeriodId === FULL_PERIOD_DEF.id
        ? FULL_PERIOD_DEF
        : CALENDAR_MONTHS.find((m) => m.id === selectedPeriodId) ?? CALENDAR_MONTHS[0],
    [selectedPeriodId]
  );

  // Dashboard is visible only after pressing "Crear dashboard" for the active venue + month
  const isGeneratedForCurrentSelection =
    generatedConfig !== null &&
    generatedConfig.venueId === venue.id &&
    generatedConfig.periodId === selectedPeriodId;

  const dashboard = useMemo(() => {
    if (!isGeneratedForCurrentSelection) return null;
    void refreshSeed;
    return computeVenueMonthlyDashboard(venue, selectedPeriodId, occupancyIndex);
  }, [isGeneratedForCurrentSelection, venue, selectedPeriodId, occupancyIndex, refreshSeed]);

  const isConsolidated = selectedPeriodId === FULL_PERIOD_DEF.id;

  const handleCreateOrUpdateDashboard = () => {
    setGeneratedConfig({ venueId: venue.id, periodId: selectedPeriodId });
    setRefreshSeed((n) => n + 1);
  };

  return (
    <div className="pt-2 pb-4">
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-5">
        {/* Header with Venue Selector, Month Selector & "Crear dashboard" Primary Action */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-900">
              DASHBOARD MENSUAL DE DISPONIBILIDAD POR SEDE
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Genera el resumen de días libres por cabaña y capacidad (PAX) con cálculo exacto día
              por día.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Synced Venue Selector */}
            <label className="inline-flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs">
              <span className="font-semibold text-slate-500">Sede:</span>
              <select
                aria-label="Seleccionar sede para dashboard mensual"
                value={venue.id}
                onChange={(e) => {
                  onSelectVenue(e.target.value);
                  setGeneratedConfig(null);
                }}
                className="bg-transparent font-bold text-slate-900 focus:outline-none cursor-pointer"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>

            {/* Month Selector */}
            <label className="inline-flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs">
              <span className="font-semibold text-slate-500">Mes:</span>
              <select
                aria-label="Seleccionar mes para dashboard mensual"
                value={selectedPeriodId}
                onChange={(e) => {
                  setSelectedPeriodId(e.target.value);
                  setGeneratedConfig(null);
                }}
                className="bg-transparent font-bold text-slate-900 focus:outline-none cursor-pointer"
              >
                {CALENDAR_MONTHS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
                <option value={FULL_PERIOD_DEF.id}>{FULL_PERIOD_DEF.label}</option>
              </select>
            </label>

            {/* Primary Action or Subtle Update/Hide Controls */}
            {!isGeneratedForCurrentSelection ? (
              <button
                type="button"
                onClick={handleCreateOrUpdateDashboard}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-xs transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                <BarChart3 className="w-4 h-4 shrink-0" />
                <span>Crear dashboard</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCreateOrUpdateDashboard}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                  title="Actualizar datos del dashboard"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Actualizar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGeneratedConfig(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                  title="Ocultar dashboard mensual"
                >
                  <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                  <span>Ocultar</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Compact Default State vs Generated Dashboard */}
        {!dashboard ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-5 py-4 rounded-xl bg-slate-50/80 border border-slate-200">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-slate-800">
                  Listo para generar el resumen mensual de{' '}
                  <span className="text-emerald-800">{venue.name}</span> ·{' '}
                  <span className="text-slate-900">{selectedPeriod.label}</span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Presiona <strong>Crear dashboard</strong> para calcular los indicadores, barras de
                  disponibilidad y fechas libres de cada cabaña sin saturar la vista inicial.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCreateOrUpdateDashboard}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-emerald-900 bg-emerald-100 hover:bg-emerald-200/80 border border-emerald-300 rounded-lg transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Crear dashboard ahora</span>
            </button>
          </div>
        ) : (
          <div
            key={`${venue.id}-${selectedPeriodId}-${refreshSeed}`}
            className="space-y-6 animate-content-swap"
          >
            {/* Top 4 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* KPI 1 */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>
                    {isConsolidated
                      ? 'Días disponibles en el periodo'
                      : 'Días disponibles en el mes'}
                  </span>
                  <CalendarCheck2 className="w-4 h-4 text-emerald-700 shrink-0" />
                </div>
                <div className="text-xl font-bold text-slate-900 font-mono-tabular">
                  {dashboard.totalFreeDays}{' '}
                  <span className="text-xs font-medium text-slate-500">
                    de {dashboard.totalPossibleDays} días
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {venue.name} · {dashboard.period.shortLabel}
                </p>
              </div>

              {/* KPI 2 */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>% Disponibilidad de la sede</span>
                  <Percent className="w-4 h-4 text-emerald-700 shrink-0" />
                </div>
                <div className="text-xl font-bold text-emerald-800 font-mono-tabular">
                  {dashboard.globalPercentage}%
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 animate-bar-grow"
                    style={{ width: `${dashboard.globalPercentage}%` }}
                  />
                </div>
              </div>

              {/* KPI 3 */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Cabaña con más días libres</span>
                  <Trophy className="w-4 h-4 text-emerald-700 shrink-0" />
                </div>
                {dashboard.topCabin ? (
                  <>
                    <div className="text-base font-bold text-slate-900 truncate">
                      {dashboard.topCabin.cabin.label}{' '}
                      <span className="text-xs font-semibold text-slate-600 font-mono-tabular">
                        (PAX {dashboard.topCabin.cabin.paxCapacity})
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-800 font-semibold font-mono-tabular">
                      {dashboard.topCabin.freeDaysCount} días libres
                      {dashboard.topCabinTieCount > 1
                        ? ` · empate con ${dashboard.topCabinTieCount - 1} más`
                        : ''}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">Sin datos</p>
                )}
              </div>

              {/* KPI 4 */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Capacidad (PAX) con mayor disponibilidad</span>
                  <Layers className="w-4 h-4 text-emerald-700 shrink-0" />
                </div>
                {dashboard.topPaxGroup ? (
                  <>
                    <div className="text-base font-bold text-slate-900 font-mono-tabular">
                      PAX {dashboard.topPaxGroup.paxCapacity}
                    </div>
                    <p className="text-[11px] text-emerald-800 font-semibold font-mono-tabular">
                      {dashboard.topPaxGroup.totalFreeDays} días libres (
                      {dashboard.topPaxGroup.percentage}% libre)
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">Sin datos</p>
                )}
              </div>
            </div>

            {/* Consolidated Matrix OR Single-Month Table */}
            {isConsolidated ? (
              <div className="w-full overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full min-w-[920px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="px-4 py-3 font-semibold border-r border-slate-700 w-[170px]">
                        Cabaña / PAX
                      </th>
                      {CALENDAR_MONTHS.map((m) => (
                        <th
                          key={m.id}
                          className="px-2.5 py-3 font-semibold text-center border-r border-slate-700"
                        >
                          <div>{m.shortLabel}</div>
                          <div className="text-[10px] font-normal text-slate-300 font-mono-tabular">
                            ({m.totalDays}d)
                          </div>
                        </th>
                      ))}
                      <th className="px-3.5 py-3 font-semibold text-center bg-emerald-800">
                        <div>Total Periodo</div>
                        <div className="text-[10px] font-normal text-emerald-100 font-mono-tabular">
                          ({FULL_PERIOD_DEF.totalDays}d)
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboard.groups.map((group) => (
                      <Fragment key={group.groupId}>
                        <tr className="bg-[#E5E7EB] border-y border-slate-300">
                          <td
                            colSpan={9}
                            className="px-4 py-2 text-xs font-bold tracking-wide text-slate-800 uppercase"
                          >
                            {group.bannerTitle} · Cupo grupo: {group.totalFreeDays} de{' '}
                            {group.totalPossibleDays} días ({group.percentage}%)
                          </td>
                        </tr>

                        {group.cabins.map((cabinItem) => (
                          <tr
                            key={cabinItem.cabin.id}
                            className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50/70 transition-colors"
                          >
                            <td className="px-4 py-3 border-r border-slate-200">
                              <button
                                type="button"
                                onClick={() => onSelectCabinMonth(cabinItem, null)}
                                className="text-left group cursor-pointer"
                              >
                                <div className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                                  {cabinItem.cabin.label}
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono-tabular">
                                  PAX {cabinItem.cabin.paxCapacity}
                                </div>
                              </button>
                            </td>

                            {cabinItem.perMonthCounts.map(({ month, freeDays, percentage }) => (
                              <td
                                key={month.id}
                                className="px-2 py-2.5 text-center border-r border-slate-200"
                              >
                                <button
                                  type="button"
                                  onClick={() => onSelectCabinMonth(cabinItem, month)}
                                  className={`w-full px-2 py-1.5 rounded-md font-mono-tabular transition-colors cursor-pointer ${
                                    freeDays > 0
                                      ? 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-200'
                                      : 'bg-slate-100 text-slate-400 hover:bg-slate-200/70'
                                  }`}
                                  title={`Ver fechas libres de ${cabinItem.cabin.label} en ${month.label}`}
                                >
                                  <div className="font-bold">
                                    {freeDays}/{month.totalDays}
                                  </div>
                                  <div className="text-[10px] opacity-80">{percentage}%</div>
                                </button>
                              </td>
                            ))}

                            <td className="px-3.5 py-2.5 text-center bg-emerald-50/40">
                              <button
                                type="button"
                                onClick={() => onSelectCabinMonth(cabinItem, null)}
                                className="w-full px-2.5 py-1.5 rounded-md bg-emerald-100/80 hover:bg-emerald-200/80 text-emerald-950 font-mono-tabular cursor-pointer transition-colors"
                                title="Ver resumen de fechas libres de todo el periodo"
                              >
                                <div className="font-bold">
                                  {cabinItem.freeDaysCount}/{cabinItem.totalDaysCount}
                                </div>
                                <div className="text-[10px] font-semibold text-emerald-800">
                                  {cabinItem.percentage}%
                                </div>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="w-full overflow-x-auto border border-slate-200 rounded-xl">
                <div className="min-w-[840px]">
                  {/* Column Header */}
                  <div className="grid grid-cols-[180px_220px_200px_minmax(0,1fr)] bg-slate-900 text-white text-xs font-semibold border-b border-slate-700">
                    <div className="px-4 py-3 border-r border-slate-700">Cabaña + PAX</div>
                    <div className="px-4 py-3 border-r border-slate-700">
                      Días disponibles ({dashboard.period.shortLabel})
                    </div>
                    <div className="px-4 py-3 border-r border-slate-700">Disponibilidad</div>
                    <div className="px-4 py-3">
                      Resumen de fechas y semanas disponibles
                    </div>
                  </div>

                  {dashboard.groups.map((group) => (
                    <div key={group.groupId}>
                      {/* Gray PAX Group Banner */}
                      <div className="flex items-center justify-between px-4 py-2 bg-[#E5E7EB] border-b border-slate-300/80 text-xs font-bold tracking-wide text-slate-800 uppercase">
                        <span>{group.bannerTitle}</span>
                        <span className="font-mono-tabular text-[11px] font-semibold text-slate-700 normal-case">
                          Grupo PAX {group.paxCapacity}: {group.totalFreeDays} de{' '}
                          {group.totalPossibleDays} días libres ({group.percentage}%)
                        </span>
                      </div>

                      {/* Cabin Rows */}
                      {group.cabins.map((cabinItem) => {
                        const rangeSummary =
                          cabinItem.ranges.length === 0
                            ? 'Sin días libres en este mes'
                            : cabinItem.ranges
                                .slice(0, 3)
                                .map((r) =>
                                  r.daysCount === 1
                                    ? formatSlashDate(r.startDate).slice(0, 5)
                                    : `${formatSlashDate(r.startDate).slice(0, 5)} al ${formatSlashDate(r.endDate).slice(0, 5)} (${r.daysCount}d)`
                                )
                                .join(' · ') +
                              (cabinItem.ranges.length > 3
                                ? ` · +${cabinItem.ranges.length - 3} más`
                                : '');

                        return (
                          <button
                            key={cabinItem.cabin.id}
                            type="button"
                            onClick={() => onSelectCabinMonth(cabinItem, null)}
                            className="w-full text-left grid grid-cols-[180px_220px_200px_minmax(0,1fr)] items-center border-b border-slate-200 last:border-b-0 bg-white hover:bg-emerald-50/40 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700"
                          >
                            {/* Col 1: Cabaña + PAX */}
                            <div className="px-4 py-3.5 border-r border-slate-200 flex items-center justify-between gap-2">
                              <span className="text-[13px] font-bold text-slate-900">
                                {cabinItem.cabin.label}
                              </span>
                              <span className="text-xs font-medium text-slate-500 font-mono-tabular">
                                PAX {cabinItem.cabin.paxCapacity}
                              </span>
                            </div>

                            {/* Col 2: Total available days */}
                            <div className="px-4 py-3.5 border-r border-slate-200 font-mono-tabular text-xs">
                              <span
                                className={`font-bold ${
                                  cabinItem.freeDaysCount > 0
                                    ? 'text-emerald-800'
                                    : 'text-slate-400'
                                }`}
                              >
                                {cabinItem.freeDaysCount}{' '}
                                {cabinItem.freeDaysCount === 1
                                  ? 'día disponible'
                                  : 'días disponibles'}
                              </span>{' '}
                              <span className="text-slate-500">
                                de {cabinItem.totalDaysCount} días
                              </span>
                            </div>

                            {/* Col 3: Soft progress bar + % */}
                            <div className="px-4 py-3.5 border-r border-slate-200 flex items-center gap-3">
                              <div className="flex-1 h-2.5 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 animate-bar-grow"
                                  style={{ width: `${cabinItem.percentage}%` }}
                                />
                              </div>
                              <span className="w-10 text-right text-xs font-bold font-mono-tabular text-slate-800">
                                {cabinItem.percentage}%
                              </span>
                            </div>

                            {/* Col 4: Concise ranges + weekly slices */}
                            <div className="px-4 py-3 space-y-1">
                              <div className="text-xs font-semibold text-slate-800 font-mono-tabular truncate">
                                {rangeSummary}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono-tabular text-slate-500">
                                {cabinItem.weekSlices.map((slice, idx) => (
                                  <span key={idx} className="whitespace-nowrap">
                                    {slice.label}:{' '}
                                    <strong
                                      className={
                                        slice.freeDays > 0
                                          ? 'text-emerald-700'
                                          : 'text-slate-400 font-medium'
                                      }
                                    >
                                      {slice.freeDays}/{slice.totalDays}d
                                    </strong>
                                  </span>
                                ))}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Footer Note */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-500">
              <div className="flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>
                  Haz clic en cualquier cabaña para ver el listado completo de fechas libres del mes.
                </span>
              </div>
              <span className="font-mono-tabular">
                Sede: <strong className="text-slate-800">{venue.name}</strong> · Periodo:{' '}
                <strong className="text-slate-800">{dashboard.period.label}</strong>
              </span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
