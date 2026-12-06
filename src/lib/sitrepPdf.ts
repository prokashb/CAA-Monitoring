import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DESK_ID,
  DISTRICT_NAME,
  OFFICE_NAME,
  PIPELINE_STAGES,
  PORTAL_TITLE,
  formatOfficerName,
  formatReportDateDisplay,
  formatSavedTimestamp,
  formatStageLabel,
  type DeoSchedule,
  type DeskState,
  type DispatchLot,
  type ShiftHandover,
  type ShiftLog,
  type StakeholderUnit,
} from '../types/caa';

interface SitrepPdfParams {
  desk: DeskState;
  lots: DispatchLot[];
  shiftLogs: ShiftLog[];
  handovers: ShiftHandover[];
  deoSchedules: DeoSchedule[];
  generatedBy: string;
  activeUnit: StakeholderUnit;
}

type RGB = [number, number, number];

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  const anyDoc = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return anyDoc.lastAutoTable?.finalY ?? fallback;
}

function drawSectionHeading(doc: jsPDF, num: string, title: string, y: number, accent: RGB): number {
  doc.setFillColor(accent[0], accent[1], accent[2]);
  doc.rect(14, y, 2.8, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`${num}. ${title}`, 19.5, y + 4.4);
  doc.setDrawColor(226, 232, 240);
  doc.line(14, y + 7.5, 196, y + 7.5);
  return y + 11;
}

function drawPipelineGroupedBarChart(
  doc: jsPDF,
  desk: DeskState,
  x: number,
  y: number,
  w: number,
  h: number
) {
  // Chart frame
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Chart 1: 6-Stage Pipeline — IAS Officer Comparison', x + 4, y + 6);

  // Legend
  doc.setFillColor(37, 99, 235);
  doc.rect(x + w - 76, y + 3.2, 3, 3, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(71, 85, 105);
  doc.text('M. Suboor Khan, IAS', x + w - 71.5, y + 5.7);

  doc.setFillColor(13, 148, 136);
  doc.rect(x + w - 38, y + 3.2, 3, 3, 'F');
  doc.text('S. Bhatia, IAS', x + w - 33.5, y + 5.7);

  const plotX = x + 13;
  const plotY = y + 12;
  const plotW = w - 18;
  const plotH = h - 24;

  const data = PIPELINE_STAGES.map((st) => ({
    label: st.shortLabel,
    suboor: desk[st.suboorField],
    saksham: desk[st.sakshamField],
  }));

  const maxVal = Math.max(
    10,
    ...data.flatMap((d) => [d.suboor, d.saksham])
  );
  const niceMax = Math.ceil(maxVal / 100) * 100 || Math.ceil(maxVal / 10) * 10;

  // Gridlines & Y labels
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  for (let i = 0; i <= 4; i++) {
    const gy = plotY + plotH - (plotH * i) / 4;
    const tickVal = Math.round((niceMax * i) / 4);
    doc.setDrawColor(226, 232, 240);
    doc.line(plotX, gy, plotX + plotW, gy);
    doc.text(tickVal.toLocaleString('en-IN'), plotX - 1.5, gy + 1.5, { align: 'right' });
  }

  const groupW = plotW / data.length;
  const barW = Math.min(7.5, groupW * 0.34);

  data.forEach((d, idx) => {
    const cx = plotX + idx * groupW + groupW / 2;
    const hSub = (d.suboor / niceMax) * plotH;
    const hSak = (d.saksham / niceMax) * plotH;

    // Suboor bar (Blue)
    doc.setFillColor(37, 99, 235);
    if (hSub > 0.3) {
      doc.rect(cx - barW - 0.8, plotY + plotH - hSub, barW, hSub, 'F');
    }
    // Saksham bar (Teal)
    doc.setFillColor(13, 148, 136);
    if (hSak > 0.3) {
      doc.rect(cx + 0.8, plotY + plotH - hSak, barW, hSak, 'F');
    }

    // Value labels above bars
    doc.setFontSize(6);
    doc.setTextColor(30, 58, 138);
    if (d.suboor > 0) {
      doc.text(String(d.suboor), cx - barW / 2 - 0.8, plotY + plotH - hSub - 1.2, { align: 'center' });
    }
    doc.setTextColor(15, 118, 110);
    if (d.saksham > 0) {
      doc.text(String(d.saksham), cx + barW / 2 + 0.8, plotY + plotH - hSak - 1.2, { align: 'center' });
    }

    // X label
    doc.setFontSize(6.5);
    doc.setTextColor(51, 65, 85);
    doc.text(d.label, cx, plotY + plotH + 5.2, { align: 'center' });
  });
}

function drawAttendanceStackedBars(
  doc: jsPDF,
  desk: DeskState,
  x: number,
  y: number,
  w: number,
  h: number
) {
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Chart 2: IAS Hearing Attendance Breakdown', x + 4, y + 6);

  const rows = [
    {
      label: 'Mohd Suboor Khan, IAS',
      attended: desk.suboorBaselineAttended,
      total: desk.suboorBaselineTotal,
      color: [37, 99, 235] as RGB,
    },
    {
      label: 'Saksham Bhatia, IAS',
      attended: desk.sakshamBaselineAttended,
      total: desk.sakshamBaselineTotal,
      color: [13, 148, 136] as RGB,
    },
    {
      label: 'Combined Ranaghat-I Desk',
      attended: desk.suboorBaselineAttended + desk.sakshamBaselineAttended,
      total: desk.suboorBaselineTotal + desk.sakshamBaselineTotal,
      color: [5, 150, 105] as RGB,
    },
  ];

  const barX = x + 4;
  const barW = w - 8;
  let curY = y + 14;

  rows.forEach((row) => {
    const pct = (row.attended / Math.max(1, row.total)) * 100;
    const absent = Math.max(0, row.total - row.attended);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(30, 41, 59);
    doc.text(row.label, barX, curY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Attended: ${row.attended.toLocaleString('en-IN')} (${pct.toFixed(1)}%) · Absent: ${absent.toLocaleString('en-IN')}`,
      barX + barW,
      curY,
      { align: 'right' }
    );

    const trackY = curY + 2;
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(barX, trackY, barW, 5.5, 1.2, 1.2, 'F');
    doc.setFillColor(row.color[0], row.color[1], row.color[2]);
    doc.roundedRect(barX, trackY, Math.max(2, (barW * pct) / 100), 5.5, 1.2, 1.2, 'F');

    curY += 13.5;
  });
}

function drawShiftThroughputChart(
  doc: jsPDF,
  shiftLogs: ShiftLog[],
  x: number,
  y: number,
  w: number,
  h: number
) {
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Chart 3: 24x7 Shift Throughput (Recent Days)', x + 4, y + 6);

  // Legend
  const legendItems: { label: string; rgb: RGB; offset: number }[] = [
    { label: 'Morning', rgb: [37, 99, 235], offset: 52 },
    { label: 'Evening', rgb: [217, 119, 6], offset: 33 },
    { label: 'Night', rgb: [124, 58, 237], offset: 15 },
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  legendItems.forEach((it) => {
    doc.setFillColor(it.rgb[0], it.rgb[1], it.rgb[2]);
    doc.rect(x + w - it.offset - 3.5, y + 3.4, 2.8, 2.8, 'F');
    doc.setTextColor(71, 85, 105);
    doc.text(it.label, x + w - it.offset, y + 5.7);
  });

  const byDate = new Map<string, { date: string; Morning: number; Evening: number; Night: number }>();
  shiftLogs.forEach((l) => {
    const entry = byDate.get(l.logDate) ?? { date: l.logDate, Morning: 0, Evening: 0, Night: 0 };
    entry[l.shift] += l.filesProcessed;
    byDate.set(l.logDate, entry);
  });
  const rows = Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-6);

  if (rows.length === 0) {
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No 24x7 shift movement logs recorded yet.', x + w / 2, y + h / 2 + 2, {
      align: 'center',
    });
    return;
  }

  const plotX = x + 12;
  const plotY = y + 13;
  const plotW = w - 16;
  const plotH = h - 24;
  const maxTotal = Math.max(
    10,
    ...rows.map((r) => r.Morning + r.Evening + r.Night)
  );
  const niceMax = Math.ceil(maxTotal / 50) * 50 || Math.ceil(maxTotal / 10) * 10;

  doc.setFontSize(6.2);
  doc.setTextColor(100, 116, 139);
  for (let i = 0; i <= 3; i++) {
    const gy = plotY + plotH - (plotH * i) / 3;
    doc.setDrawColor(226, 232, 240);
    doc.line(plotX, gy, plotX + plotW, gy);
    doc.text(String(Math.round((niceMax * i) / 3)), plotX - 1.5, gy + 1.4, { align: 'right' });
  }

  const slotW = plotW / rows.length;
  const barW = Math.min(11, slotW * 0.55);

  rows.forEach((r, idx) => {
    const bx = plotX + idx * slotW + (slotW - barW) / 2;
    let bottomY = plotY + plotH;

    const segments: { val: number; rgb: RGB }[] = [
      { val: r.Morning, rgb: [37, 99, 235] },
      { val: r.Evening, rgb: [217, 119, 6] },
      { val: r.Night, rgb: [124, 58, 237] },
    ];
    segments.forEach((seg) => {
      if (seg.val <= 0) return;
      const sh = (seg.val / niceMax) * plotH;
      doc.setFillColor(seg.rgb[0], seg.rgb[1], seg.rgb[2]);
      doc.rect(bx, bottomY - sh, barW, sh, 'F');
      bottomY -= sh;
    });

    const total = r.Morning + r.Evening + r.Night;
    doc.setFontSize(6);
    doc.setTextColor(15, 23, 42);
    doc.text(String(total), bx + barW / 2, bottomY - 1.2, { align: 'center' });

    doc.setFontSize(6.2);
    doc.setTextColor(71, 85, 105);
    doc.text(r.date.slice(5), bx + barW / 2, plotY + plotH + 4.8, { align: 'center' });
  });
}

function drawStageCompletionFunnelChart(
  doc: jsPDF,
  desk: DeskState,
  x: number,
  y: number,
  w: number,
  h: number
) {
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  const attended = Math.max(1, desk.suboorBaselineAttended + desk.sakshamBaselineAttended);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Chart 4: Stage Completion % (of ${attended.toLocaleString('en-IN')} Attended)`, x + 4, y + 6);
  const labelW = 24;
  const barX = x + 4 + labelW;
  const barW = w - labelW - 22;
  let curY = y + 13;

  PIPELINE_STAGES.forEach((st) => {
    const val = desk[st.suboorField] + desk[st.sakshamField];
    const pct = Math.min(100, (val / attended) * 100);
    const rgb = hexToRgb(st.colorHex);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(51, 65, 85);
    doc.text(`${st.order}. ${st.shortLabel}`, x + 4, curY + 3.4);

    doc.setFillColor(226, 232, 240);
    doc.roundedRect(barX, curY, barW, 4.4, 1, 1, 'F');
    if (pct > 0) {
      doc.setFillColor(rgb[0], rgb[1], rgb[2]);
      doc.roundedRect(barX, curY, Math.max(1.5, (barW * pct) / 100), 4.4, 1, 1, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    doc.text(`${pct.toFixed(1)}%`, barX + barW + 2, curY + 3.4);

    curY += 7.2;
  });
}

export function exportSituationReportPdf({
  desk,
  lots,
  shiftLogs,
  handovers,
  deoSchedules,
  generatedBy,
  activeUnit,
}: SitrepPdfParams): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const totalBaseline = desk.suboorBaselineTotal + desk.sakshamBaselineTotal;
  const totalAttended = desk.suboorBaselineAttended + desk.sakshamBaselineAttended;
  const combinedDm = desk.suboorForwardedDm + desk.sakshamForwardedDm;
  const openLots = lots.filter((l) => l.status === 'dispatched' || l.status === 'in_transit');
  const totalDeoTarget = deoSchedules.reduce((s, d) => s + d.assignedFiles, 0);
  const totalDeoDone = deoSchedules.reduce((s, d) => s + d.completedFiles, 0);
  const reportDateStr = formatReportDateDisplay(desk.reportDate);
  const savedAtStr = formatSavedTimestamp(desk.updatedAtIso, desk.reportDate);

  // =========================================================================
  // PAGE 1: Executive Header, KPI Cards, Baselines Table, Charts 1 & 2
  // =========================================================================
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 34, 'F');
  // Gold executive rule
  doc.setFillColor(217, 119, 6);
  doc.rect(0, 34, pageWidth, 1.4, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text('GOVERNMENT OF WEST BENGAL  ·  OFFICE OF THE BLOCK DEVELOPMENT OFFICER', 14, 10);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`${PORTAL_TITLE} — Official SITREP`, 14, 19);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`${OFFICE_NAME}, ${DISTRICT_NAME}  |  Desk ID: ${DESK_ID}`, 14, 26.5);

  doc.setFontSize(7.5);
  doc.setTextColor(226, 232, 240);
  doc.text(`Report Date (Locked): ${reportDateStr}`, pageWidth - 14, 12.5, { align: 'right' });
  doc.text(`Last Saved: ${savedAtStr}`, pageWidth - 14, 17.5, { align: 'right' });
  doc.text(`Prepared By: ${generatedBy}`, pageWidth - 14, 22.5, { align: 'right' });
  doc.text(`Unit: ${activeUnit}  |  Active Shift: ${desk.activeShift}`, pageWidth - 14, 27.5, {
    align: 'right',
  });

  // 4 Multicolor KPI Boxes
  const kpiCards: { label: string; value: string; sub: string; bg: RGB; accent: RGB }[] = [
    {
      label: 'IAS ATTENDED BASELINE',
      value: `${totalAttended.toLocaleString('en-IN')} / ${totalBaseline.toLocaleString('en-IN')}`,
      sub: `${((totalAttended / Math.max(1, totalBaseline)) * 100).toFixed(2)}% Attendance`,
      bg: [239, 246, 255],
      accent: [37, 99, 235],
    },
    {
      label: 'FORWARDED TO DM, NADIA',
      value: combinedDm.toLocaleString('en-IN'),
      sub: `${((combinedDm / Math.max(1, totalAttended)) * 100).toFixed(1)}% of Attended`,
      bg: [236, 253, 245],
      accent: [5, 150, 105],
    },
    {
      label: 'DEO SHIFT TARGETS',
      value: `${totalDeoDone.toLocaleString('en-IN')} / ${totalDeoTarget.toLocaleString('en-IN')}`,
      sub: `${deoSchedules.length} Duties Scheduled`,
      bg: [245, 243, 255],
      accent: [124, 58, 237],
    },
    {
      label: 'DISPATCH MEMO LOTS',
      value: `${lots.length} Total`,
      sub: `${openLots.length} Open / In Transit`,
      bg: [255, 251, 235],
      accent: [217, 119, 6],
    },
  ];

  const cardW = 43.2;
  const cardGap = 3.05;
  kpiCards.forEach((card, i) => {
    const cx = 14 + i * (cardW + cardGap);
    doc.setFillColor(card.bg[0], card.bg[1], card.bg[2]);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(cx, 40, cardW, 21, 2, 2, 'FD');
    doc.setFillColor(card.accent[0], card.accent[1], card.accent[2]);
    doc.rect(cx, 40, cardW, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(card.accent[0], card.accent[1], card.accent[2]);
    doc.text(card.label, cx + 3, 46);

    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(card.value, cx + 3, 53.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(71, 85, 105);
    doc.text(card.sub, cx + 3, 58.5);
  });

  // Section 01: Completed IAS Hearing Baselines Table
  let y = drawSectionHeading(doc, '01', 'Completed IAS Hearing Baselines', 67, [37, 99, 235]);
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['IAS Hearing Officer', 'Total Hearings', 'Attended', 'Absent / Unattended', 'Attendance %']],
    body: [
      [
        'Mohd Suboor Khan, IAS',
        desk.suboorBaselineTotal.toLocaleString('en-IN'),
        desk.suboorBaselineAttended.toLocaleString('en-IN'),
        (desk.suboorBaselineTotal - desk.suboorBaselineAttended).toLocaleString('en-IN'),
        `${((desk.suboorBaselineAttended / Math.max(1, desk.suboorBaselineTotal)) * 100).toFixed(2)}%`,
      ],
      [
        'Saksham Bhatia, IAS',
        desk.sakshamBaselineTotal.toLocaleString('en-IN'),
        desk.sakshamBaselineAttended.toLocaleString('en-IN'),
        (desk.sakshamBaselineTotal - desk.sakshamBaselineAttended).toLocaleString('en-IN'),
        `${((desk.sakshamBaselineAttended / Math.max(1, desk.sakshamBaselineTotal)) * 100).toFixed(2)}%`,
      ],
      [
        'Combined Desk Total',
        totalBaseline.toLocaleString('en-IN'),
        totalAttended.toLocaleString('en-IN'),
        (totalBaseline - totalAttended).toLocaleString('en-IN'),
        `${((totalAttended / Math.max(1, totalBaseline)) * 100).toFixed(2)}%`,
      ],
    ],
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8, fontStyle: 'bold' },
    styles: { fontSize: 8, cellPadding: 2.6, textColor: [30, 41, 59] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right', fontStyle: 'bold' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(hook) {
      if (hook.section === 'body' && hook.row.index === 2) {
        hook.cell.styles.fillColor = [241, 245, 249];
        hook.cell.styles.fontStyle = 'bold';
      }
    },
  });

  y = getLastTableY(doc, 108) + 7;

  // Visual Analytics Charts 1 & 2 on Page 1
  drawPipelineGroupedBarChart(doc, desk, 14, y, 182, 62);
  y += 67;
  drawAttendanceStackedBars(doc, desk, 14, y, 182, 54);

  // =========================================================================
  // PAGE 2: 6-Stage Pipeline Matrix, Charts 3 & 4, and DEO Shift Schedule
  // =========================================================================
  doc.addPage();
  y = drawSectionHeading(doc, '02', '6-Stage File Movement Pipeline Matrix', 16, [13, 148, 136]);

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [
      [
        'Stage',
        'Responsible Unit',
        'Mohd Suboor Khan, IAS',
        'Saksham Bhatia, IAS',
        'Combined',
        '% of Attended',
      ],
    ],
    body: PIPELINE_STAGES.map((st) => {
      const s = desk[st.suboorField];
      const k = desk[st.sakshamField];
      const tot = s + k;
      return [
        `${st.order}. ${st.label}`,
        st.ownerUnit,
        s.toLocaleString('en-IN'),
        k.toLocaleString('en-IN'),
        tot.toLocaleString('en-IN'),
        `${((tot / Math.max(1, totalAttended)) * 100).toFixed(1)}%`,
      ];
    }),
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8, fontStyle: 'bold' },
    styles: { fontSize: 8, cellPadding: 2.6 },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(hook) {
      if (hook.section === 'body' && hook.column.index === 0) {
        const st = PIPELINE_STAGES[hook.row.index];
        if (st) {
          hook.cell.styles.textColor = hexToRgb(st.colorHex);
          hook.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  y = getLastTableY(doc, 80) + 7;

  // Charts 3 & 4 side by side
  drawShiftThroughputChart(doc, shiftLogs, 14, y, 89, 59);
  drawStageCompletionFunnelChart(doc, desk, 107, y, 89, 59);
  y += 66;

  // Section 03: DEO Shift Duty Schedule & File Targets
  y = drawSectionHeading(doc, '03', 'DEO Shift Duty Schedule & Assigned File Targets', y, [124, 58, 237]);
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [
      ['Date & Shift', 'DEO Name', 'IAS Scope', 'Scanned', 'Uploaded', 'Forwarded', 'Status'],
    ],
    body:
      deoSchedules.length > 0
        ? deoSchedules.slice(0, 14).map((s) => [
            `${s.scheduleDate} (${s.shift})`,
            s.deoName,
            formatOfficerName(s.iasOfficer),
            `${(s.scannedFiles ?? 0).toLocaleString('en-IN')} / ${(s.assignedScanning ?? 0).toLocaleString('en-IN')}`,
            `${(s.uploadedFiles ?? 0).toLocaleString('en-IN')} / ${(s.assignedUploading ?? 0).toLocaleString('en-IN')}`,
            `${(s.forwardedFiles ?? 0).toLocaleString('en-IN')} / ${(s.assignedForwarding ?? 0).toLocaleString('en-IN')}`,
            s.status.replace('_', ' ').toUpperCase(),
          ])
        : [['—', 'No DEO shift duties scheduled yet', '—', '0 / 0', '0 / 0', '0 / 0', '—']],
    headStyles: { fillColor: [91, 33, 182], textColor: 255, fontSize: 7.4, fontStyle: 'bold' },
    styles: { fontSize: 7.2, cellPadding: 2.2 },
    columnStyles: {
      3: { halign: 'right', fontStyle: 'bold' },
      4: { halign: 'right', fontStyle: 'bold' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // =========================================================================
  // PAGE 3: DEO-Wise Scanning & Uploading Report, Dispatch Lots & Handover
  // =========================================================================
  doc.addPage();
  const deoAggMap = new Map<
    string,
    {
      logDate: string;
      shift: string;
      deoName: string;
      iasOfficer: ShiftLog['iasOfficer'];
      scanning: number;
      uploading: number;
      autoSib: number;
    }
  >();
  shiftLogs
    .filter((l) => l.stage === 'scanning' || l.stage === 'uploading')
    .forEach((l) => {
      const name = (l.deoName || l.createdByName || 'DEO').trim();
      const key = `${l.logDate}|${l.shift}|${name.toLowerCase()}|${l.iasOfficer}`;
      const cur = deoAggMap.get(key) ?? {
        logDate: l.logDate,
        shift: l.shift,
        deoName: name,
        iasOfficer: l.iasOfficer,
        scanning: 0,
        uploading: 0,
        autoSib: 0,
      };
      if (l.stage === 'scanning') cur.scanning += l.filesProcessed;
      if (l.stage === 'uploading') {
        cur.uploading += l.filesProcessed;
        if (l.autoForwardedSib !== false) cur.autoSib += l.filesProcessed;
      }
      deoAggMap.set(key, cur);
    });
  const deoAggRows = Array.from(deoAggMap.values()).sort((a, b) =>
    b.logDate.localeCompare(a.logDate)
  );

  y = drawSectionHeading(
    doc,
    '04',
    `DEO-Wise Scanning & Uploading Output (${deoAggRows.length} Logged Groups)`,
    16,
    [8, 145, 178]
  );
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['Date & Shift', 'DEO / Operator', 'IAS Officer', 'Scanned', 'Uploaded', 'Auto-Fwd SIB']],
    body:
      deoAggRows.length > 0
        ? deoAggRows.slice(0, 18).map((r) => [
            `${r.logDate} (${r.shift})`,
            r.deoName,
            formatOfficerName(r.iasOfficer),
            r.scanning.toLocaleString('en-IN'),
            r.uploading.toLocaleString('en-IN'),
            r.autoSib.toLocaleString('en-IN'),
          ])
        : [['—', 'No DEO Scanning or Uploading entries logged yet', '—', '0', '0', '0']],
    headStyles: { fillColor: [21, 94, 117], textColor: 255, fontSize: 7.6, fontStyle: 'bold' },
    styles: { fontSize: 7.5, cellPadding: 2.3 },
    columnStyles: {
      3: { halign: 'right', fontStyle: 'bold' },
      4: { halign: 'right', fontStyle: 'bold' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
  });

  y = getLastTableY(doc, 72) + 8;
  if (y > 195) {
    doc.addPage();
    y = 16;
  }

  y = drawSectionHeading(doc, '05', `Tracked Dispatch Lots Summary (${lots.length} Total · ${openLots.length} Open)`, y, [217, 119, 6]);

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['Memo Number', 'Date', 'IAS Officer', 'Route & Stage', 'Files', 'Status']],
    body:
      lots.length > 0
        ? lots.slice(0, 16).map((lot) => [
            lot.memoNumber,
            lot.dispatchDate,
            formatOfficerName(lot.iasOfficer),
            `${lot.sendingUnit} -> ${lot.receivingUnit} (${formatStageLabel(lot.toStage)})`,
            lot.fileCount.toLocaleString('en-IN'),
            lot.status.replace('_', ' ').toUpperCase(),
          ])
        : [['—', '—', 'No dispatch lots issued yet', '—', '0', '—']],
    headStyles: { fillColor: [180, 83, 9], textColor: 255, fontSize: 7.6, fontStyle: 'bold' },
    styles: { fontSize: 7.5, cellPadding: 2.3 },
    columnStyles: {
      4: { halign: 'right', fontStyle: 'bold' },
    },
  });

  y = getLastTableY(doc, 130) + 8;

  // Section 06: Latest 24x7 Shift Handover Briefing
  if (y > 215) {
    doc.addPage();
    y = 16;
  }
  y = drawSectionHeading(doc, '06', 'Latest 24x7 Shift Handover Briefing', y, [5, 150, 105]);
  const latestHandover = handovers[0] ?? null;

  if (latestHandover) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, y, 182, 42, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `${latestHandover.handoverDate}  ·  ${latestHandover.outgoingShift} -> ${latestHandover.incomingShift} Shift  ·  ${latestHandover.unit}  ·  ${latestHandover.status.toUpperCase()}`,
      18,
      y + 6.5
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(51, 65, 85);
    const summaryLines = doc.splitTextToSize(`Summary: ${latestHandover.summaryNotes}`, 174);
    doc.text(summaryLines.slice(0, 3), 18, y + 13);

    const actionLines = doc.splitTextToSize(
      `Next Shift Actions: ${latestHandover.nextShiftActions}`,
      174
    );
    doc.text(actionLines.slice(0, 2), 18, y + 26.5);

    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Handed over by: ${latestHandover.outgoingByName}  |  Priority Pending Files: ${latestHandover.pendingPriorityCount.toLocaleString('en-IN')}`,
      18,
      y + 38.5
    );
    y += 50;
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('No shift handover briefing recorded yet.', 14, y + 5);
    y += 14;
  }

  // Official Sign-Off Block at bottom of final page
  const sigY = Math.max(y + 16, pageHeight - 42);
  if (sigY > pageHeight - 25) {
    doc.addPage();
  }
  const finalSigY = sigY > pageHeight - 25 ? 40 : sigY;
  const sigCols = [
    { title: 'CAA Nodal In-Charge', sub: OFFICE_NAME },
    { title: 'Amit Ghosh, BDO', sub: 'Ranaghat-I Development Block, Nadia' },
    { title: 'Submitted To', sub: 'District Magistrate, Nadia / IAS Nodal' },
  ];
  sigCols.forEach((col, i) => {
    const sx = 14 + i * 63;
    doc.setDrawColor(100, 116, 139);
    doc.line(sx, finalSigY, sx + 54, finalSigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(col.title, sx, finalSigY + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    doc.text(col.sub, sx, finalSigY + 8.5);
  });

  // Footer page numbering across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(`${PORTAL_TITLE} · ${OFFICE_NAME}, ${DISTRICT_NAME}`, 14, pageHeight - 8);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
  }

  const dateTag = desk.reportDate || 'saved';
  doc.save(`CAA_Hearing_Monitoring_SITREP_${dateTag}.pdf`);
}
