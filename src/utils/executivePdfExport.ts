import { jsPDF } from 'jspdf';
import { CalendarWeek } from '../types/booking';
import { parseDateParts } from './dateUtils';
import {
  ExecutiveDashboardData,
  formatExecutiveCompactRange,
  formatExecutiveWeekTitle,
} from './executiveAnalytics';

const MONTHS_SHORT_TITLE_ES = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

const MONTHS_SHORT_LOWER_ES = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

type Rgb = [number, number, number];

const EMERALD_DARK: Rgb = [4, 93, 68];     // #045D44
const EMERALD_LIGHT_TEXT: Rgb = [209, 250, 229];
const SLATE_900: Rgb = [15, 23, 42];
const SLATE_700: Rgb = [51, 65, 85];
const SLATE_500: Rgb = [100, 116, 139];
const SLATE_200: Rgb = [226, 232, 240];
const SLATE_100: Rgb = [241, 245, 249];
const SLATE_50: Rgb = [248, 250, 252];
const WHITE: Rgb = [255, 255, 255];

const GREEN_BAR: Rgb = [21, 128, 61];     // #15803D
const AMBER_BAR: Rgb = [217, 119, 6];     // #D97706
const RED_BAR: Rgb = [220, 38, 38];       // #DC2626

function getBarColorRgb(percentage: number): Rgb {
  if (percentage >= 50) return GREEN_BAR;
  if (percentage >= 25) return AMBER_BAR;
  return RED_BAR;
}

function getMatrixTileStyle(percentage: number): {
  fill: Rgb;
  border: Rgb;
  text: Rgb;
} {
  if (percentage >= 50) {
    return {
      fill: [200, 230, 201],   // #C8E6C9
      border: [167, 215, 169], // #A7D7A9
      text: [20, 83, 45],      // #14532D
    };
  }
  if (percentage >= 25) {
    return {
      fill: [253, 230, 138],   // #FDE68A
      border: [252, 211, 77],  // #FCD34D
      text: [120, 53, 15],     // #78350F
    };
  }
  return {
    fill: [254, 202, 202],     // #FECACA
    border: [252, 165, 165],   // #FCA5A5
    text: [127, 29, 29],       // #7F1D1D
  };
}

function getBadgeStyle(percentage: number): {
  fill: Rgb;
  border: Rgb;
  text: Rgb;
} {
  if (percentage >= 50) {
    return {
      fill: [220, 245, 227],   // #DCF5E3
      border: [167, 215, 169],
      text: [20, 83, 45],
    };
  }
  if (percentage >= 25) {
    return {
      fill: [254, 243, 199],   // #FEF3C7
      border: [252, 211, 77],
      text: [146, 64, 14],
    };
  }
  return {
    fill: [254, 226, 226],     // #FEE2E2
    border: [252, 165, 165],
    text: [153, 27, 27],
  };
}

function sanitizePdfText(text: string): string {
  return text.replace(/[\u2013\u2014]/g, '-');
}

function formatGenerationTimestamp(): string {
  const now = new Date();
  const day = now.getDate();
  const month = MONTHS_SHORT_LOWER_ES[now.getMonth()];
  const year = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}:${mm}`;
}

export function buildExecutivePdfFilename(week: CalendarWeek): string {
  const s = parseDateParts(week.startDate);
  const e = parseDateParts(week.endDate);
  const sMonth = MONTHS_SHORT_TITLE_ES[s.month - 1];
  const eMonth = MONTHS_SHORT_TITLE_ES[e.month - 1];

  if (s.year === e.year) {
    return `Dashboard_Ejecutivo_${s.day}_${sMonth}_${e.day}_${eMonth}_${s.year}.pdf`;
  }
  return `Dashboard_Ejecutivo_${s.day}_${sMonth}_${s.year}_${e.day}_${eMonth}_${e.year}.pdf`;
}

export function exportExecutiveDashboardPdf(data: ExecutiveDashboardData): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 12;
  const contentWidth = pageWidth - margin * 2; // 186mm
  const bottomLimit = pageHeight - 15; // 282mm

  const setFill = (c: Rgb) => doc.setFillColor(c[0], c[1], c[2]);
  const setDraw = (c: Rgb) => doc.setDrawColor(c[0], c[1], c[2]);
  const setText = (c: Rgb) => doc.setTextColor(c[0], c[1], c[2]);

  const generatedTimestamp = formatGenerationTimestamp();
  let y = 12;

  // 1. Executive Header Banner
  setFill(EMERALD_DARK);
  doc.roundedRect(margin, y, contentWidth, 23, 2.5, 2.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  setText(WHITE);
  doc.text('Disponibilidad semanal de sedes', margin + 5, y + 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  setText(EMERALD_LIGHT_TEXT);
  doc.text(
    sanitizePdfText(`${formatExecutiveWeekTitle(data.activeWeek)} · Generado: ${generatedTimestamp}`),
    margin + 5,
    y + 15.5
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  setText(EMERALD_LIGHT_TEXT);
  doc.text('SISTEMA DE RESERVAS - MULTI-SEDE', margin + contentWidth - 5, y + 8.5, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('Resumen ejecutivo en tiempo real', margin + contentWidth - 5, y + 15.5, {
    align: 'right',
  });

  y += 27;

  // 2. Color Guide Strip
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  setText(SLATE_700);
  doc.text('Cómo leerlo:', margin, y + 3);

  const legendItems: { label: string; fill: Rgb; border: Rgb; x: number }[] = [
    { label: 'Mucho libre (50% o más)', fill: [200, 230, 201], border: [129, 199, 132], x: margin + 22 },
    { label: 'Poco libre (25% a 49%)', fill: [253, 230, 138], border: [251, 191, 36], x: margin + 68 },
    { label: 'Casi llena (menos de 25%)', fill: [254, 202, 202], border: [248, 113, 113], x: margin + 113 },
  ];

  for (const item of legendItems) {
    setFill(item.fill);
    setDraw(item.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(item.x, y + 0.3, 3.2, 3.2, 0.5, 0.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    setText(SLATE_700);
    doc.text(item.label, item.x + 4.8, y + 3);
  }

  y += 7;

  // 3. 4 KPI Cards
  const criticalCount = data.rankedVenues.filter((v) => v.percentage < 25).length;
  const secondLowest = data.lowestVenues[1];
  const lowSubtitle =
    secondLowest && data.lowestVenues[0].venue.id !== secondLowest.venue.id
      ? `y ${secondLowest.venue.name} · ${data.lowestVenues[0].percentage}% libre`
      : `${data.lowestVenues[0].percentage}% libre en esta semana`;

  const kpis = [
    {
      title: 'Días libres en toda la red',
      value: String(data.totalFreeDays),
      sub: `de ${data.totalNetworkDays} días-cabaña de la semana`,
    },
    {
      title: 'Disponibilidad de la red',
      value: `${data.networkPercentage}%`,
      sub: 'de todas las cabañas están libres',
    },
    {
      title: 'Sede con más libre',
      value: data.topVenue.venue.name,
      sub: `${data.topVenue.percentage}% libre · hay que vender aquí`,
    },
    {
      title: 'Sedes casi llenas',
      value: criticalCount > 0 ? data.lowestVenues[0].venue.name : 'Ninguna crítica',
      sub:
        criticalCount > 0
          ? lowSubtitle
          : `Menor: ${data.lowestVenues[0].venue.name} (${data.lowestVenues[0].percentage}%)`,
    },
  ];

  const kpiGap = 3.5;
  const kpiW = (contentWidth - kpiGap * 3) / 4; // ~43.875mm
  const kpiH = 23;

  kpis.forEach((kpi, idx) => {
    const kx = margin + idx * (kpiW + kpiGap);
    setFill(WHITE);
    setDraw(SLATE_200);
    doc.setLineWidth(0.3);
    doc.roundedRect(kx, y, kpiW, kpiH, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    setText(SLATE_500);
    doc.text(kpi.title, kx + 3.5, y + 5.5);

    doc.setFont('helvetica', 'bold');
    const valFontSize = kpi.value.length > 14 ? 11.5 : kpi.value.length > 10 ? 13.5 : 16;
    doc.setFontSize(valFontSize);
    setText(SLATE_900);
    const valLines = doc.splitTextToSize(kpi.value, kpiW - 7) as string[];
    doc.text(valLines[0], kx + 3.5, y + 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    setText(SLATE_500);
    const subLines = doc.splitTextToSize(sanitizePdfText(kpi.sub), kpiW - 7) as string[];
    doc.text(subLines.slice(0, 2), kx + 3.5, y + 17.8);
  });

  y += kpiH + 4.5;

  // 4. Two-Column Charts Section: Venue Ranking & PAX Breakdown
  const twoColGap = 4;
  const leftW = 97;
  const rightW = contentWidth - leftW - twoColGap; // 85mm
  const maxRows = Math.max(data.rankedVenues.length, data.paxBreakdown.length);
  const chartsH = Math.max(69, 19 + maxRows * 5.6 + (data.bestLargeGroupPax ? 12 : 4));

  // Left card background
  setFill(WHITE);
  setDraw(SLATE_200);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, leftW, chartsH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  setText(SLATE_900);
  doc.text('¿Dónde hay más espacio para vender?', margin + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  setText(SLATE_500);
  doc.text('Porcentaje libre de cada sede esta semana, de mayor a menor.', margin + 4, y + 11);

  let barY = y + 17.5;
  const venueLabelW = 35;
  const venueTrackW = 42;
  const venueTrackX = margin + 4 + venueLabelW;

  for (const item of data.rankedVenues) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    setText(SLATE_700);
    const nameStr =
      item.venue.name.length > 20 ? `${item.venue.name.slice(0, 19)}.` : item.venue.name;
    doc.text(nameStr, margin + 4, barY + 2.3);

    setFill(SLATE_100);
    doc.roundedRect(venueTrackX, barY, venueTrackW, 2.8, 1.4, 1.4, 'F');

    const fillPct = Math.max(item.percentage > 0 ? 4 : 0, item.percentage);
    if (fillPct > 0) {
      setFill(getBarColorRgb(item.percentage));
      doc.roundedRect(
        venueTrackX,
        barY,
        (venueTrackW * fillPct) / 100,
        2.8,
        1.4,
        1.4,
        'F'
      );
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    setText(SLATE_900);
    doc.text(`${item.percentage}%`, margin + leftW - 4, barY + 2.3, { align: 'right' });

    barY += 5.5;
  }

  // Right card background
  const rightX = margin + leftW + twoColGap;
  setFill(WHITE);
  setDraw(SLATE_200);
  doc.setLineWidth(0.3);
  doc.roundedRect(rightX, y, rightW, chartsH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  setText(SLATE_900);
  doc.text('¿Qué tamaño de cabaña hay libre?', rightX + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  setText(SLATE_500);
  doc.text('Días libres esta semana según capacidad.', rightX + 4, y + 11);

  const maxPaxFreeDays = Math.max(1, ...data.paxBreakdown.map((p) => p.freeDays));
  let paxY = y + 17.5;
  const paxLabelW = 24;
  const paxTrackW = 42;
  const paxTrackX = rightX + 4 + paxLabelW;

  for (const paxItem of data.paxBreakdown) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    setText(SLATE_700);
    doc.text(`${paxItem.paxCapacity} personas`, rightX + 4, paxY + 2.3);

    setFill(SLATE_100);
    doc.roundedRect(paxTrackX, paxY, paxTrackW, 2.8, 1.4, 1.4, 'F');

    const widthPct =
      paxItem.freeDays > 0
        ? Math.max(6, Math.round((paxItem.freeDays / maxPaxFreeDays) * 100))
        : 0;
    if (widthPct > 0) {
      setFill(EMERALD_DARK);
      doc.roundedRect(
        paxTrackX,
        paxY,
        (paxTrackW * widthPct) / 100,
        2.8,
        1.4,
        1.4,
        'F'
      );
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    setText(SLATE_900);
    doc.text(String(paxItem.freeDays), rightX + rightW - 4, paxY + 2.3, { align: 'right' });

    paxY += 6;
  }

  if (data.bestLargeGroupPax) {
    const noteY = y + chartsH - 11.5;
    setDraw(SLATE_100);
    doc.setLineWidth(0.3);
    doc.line(rightX + 4, noteY - 2, rightX + rightW - 4, noteY - 2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    setText(SLATE_700);
    const noteText = `Para grupos grandes: las cabañas de ${data.bestLargeGroupPax.paxCapacity} personas son las que más días libres tienen esta semana (${data.bestLargeGroupPax.freeDays} días libres en total).`;
    const noteLines = doc.splitTextToSize(noteText, rightW - 8) as string[];
    doc.text(noteLines.slice(0, 3), rightX + 4, noteY + 1.5);
  }

  y += chartsH + 4.5;

  // 5. 6-Week Availability Matrix
  const matrixRowH = 6.6;
  const matrixHeaderH = 19;
  const matrixCardH = matrixHeaderH + data.matrixRows.length * matrixRowH + 4;

  setFill(WHITE);
  setDraw(SLATE_200);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentWidth, matrixCardH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  setText(SLATE_900);
  doc.text(`¿Cuándo hay huecos? Próximas ${data.matrixWeeks.length} semanas`, margin + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  setText(SLATE_500);
  doc.text('Cada cuadro muestra el porcentaje libre de la sede en esa semana.', margin + 4, y + 11);

  const colCount = Math.max(1, data.matrixWeeks.length);
  const matrixNameW = 38;
  const tileGap = 2;
  const tileW = (contentWidth - 8 - matrixNameW - tileGap * (colCount - 1)) / colCount;

  // Column week labels
  const headerY = y + 16.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  setText(SLATE_700);

  data.matrixWeeks.forEach((w, idx) => {
    const cx = margin + 4 + matrixNameW + idx * (tileW + tileGap) + tileW / 2;
    doc.text(sanitizePdfText(formatExecutiveCompactRange(w)), cx, headerY, { align: 'center' });
  });

  // Matrix rows
  let rowY = y + matrixHeaderH;
  for (const row of data.matrixRows) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    setText(SLATE_700);
    doc.text(row.venue.name, margin + 4, rowY + 3.8);

    row.cells.forEach((cell, idx) => {
      const tx = margin + 4 + matrixNameW + idx * (tileW + tileGap);
      const style = getMatrixTileStyle(cell.percentage);
      setFill(style.fill);
      setDraw(style.border);
      doc.setLineWidth(0.25);
      doc.roundedRect(tx, rowY, tileW, 5.1, 1, 1, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      setText(style.text);
      doc.text(`${cell.percentage}%`, tx + tileW / 2, rowY + 3.6, { align: 'center' });
    });

    rowY += matrixRowH;
  }

  y += matrixCardH + 5;

  // 6. Detail Section: "Qué vender esta semana" (3-column grid, auto-paginated without clipping)
  const drawSellSectionHeader = (isContinuation: boolean) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    setText(SLATE_900);
    const title = sanitizePdfText(
      `Qué vender esta semana (${formatExecutiveCompactRange(data.activeWeek)})${
        isContinuation ? ' · continuación' : ''
      }`
    );
    doc.text(title, margin, y + 4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    setText(SLATE_500);
    doc.text('Fechas y cabañas libres de cada sede, en palabras simples.', margin, y + 8.5);
    y += 12;
  };

  // Start "Qué vender esta semana" on a new page if remaining vertical space is tight
  if (y + 42 > bottomLimit) {
    doc.addPage();
    y = 14;
    drawSellSectionHeader(false);
  } else {
    drawSellSectionHeader(false);
  }

  const cardCols = 3;
  const cardGap = 3.5;
  const cardW = (contentWidth - cardGap * (cardCols - 1)) / cardCols; // ~59.66mm

  // Group rankedVenues into rows of 3
  for (let i = 0; i < data.rankedVenues.length; i += cardCols) {
    const rowItems = data.rankedVenues.slice(i, i + cardCols);

    // Precompute wrapped lines and uniform row card height so cards align cleanly
    const prepared = rowItems.map((item) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      const wrappedParagraphs = item.lines.flatMap((line) => {
        const clean = sanitizePdfText(line);
        return doc.splitTextToSize(clean, cardW - 7) as string[];
      });
      const height = Math.max(24, 12.5 + wrappedParagraphs.length * 3.4 + 3);
      return { item, wrappedParagraphs, height };
    });

    const rowHeight = Math.max(...prepared.map((p) => p.height));

    // Check if row fits on current page; otherwise add a new page before drawing the row
    if (y + rowHeight > bottomLimit) {
      doc.addPage();
      y = 14;
      drawSellSectionHeader(true);
    }

    prepared.forEach(({ item, wrappedParagraphs }, colIdx) => {
      const cx = margin + colIdx * (cardW + cardGap);
      setFill(SLATE_50);
      setDraw(SLATE_200);
      doc.setLineWidth(0.3);
      doc.roundedRect(cx, y, cardW, rowHeight, 2, 2, 'FD');

      // Venue title + availability badge
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      setText(SLATE_900);
      const titleLines = doc.splitTextToSize(item.venue.name, cardW - 24) as string[];
      doc.text(titleLines[0], cx + 3.5, y + 6);

      const badge = getBadgeStyle(item.percentage);
      const badgeText = `${item.percentage}% libre`;
      const badgeW = 16.5;
      setFill(badge.fill);
      setDraw(badge.border);
      doc.setLineWidth(0.2);
      doc.roundedRect(cx + cardW - badgeW - 3, y + 2.5, badgeW, 4.6, 1, 1, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.6);
      setText(badge.text);
      doc.text(badgeText, cx + cardW - 3 - badgeW / 2, y + 5.7, { align: 'center' });

      // Actionable lines
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      setText(SLATE_700);
      let lineY = y + 12;
      for (const wLine of wrappedParagraphs) {
        doc.text(wLine, cx + 3.5, lineY);
        lineY += 3.4;
      }
    });

    y += rowHeight + 3.5;
  }

  // Add subtle consistent footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    setDraw(SLATE_200);
    doc.setLineWidth(0.25);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    setText(SLATE_500);
    doc.text(
      'Datos calculados en tiempo real según las reservas cargadas en el Sistema de Reservas.',
      margin,
      pageHeight - 6.8
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - margin, pageHeight - 6.8, {
      align: 'right',
    });
  }

  const filename = buildExecutivePdfFilename(data.activeWeek);
  doc.save(filename);
  return filename;
}
