import { StoreStats } from './storeLogic';

/**
 * Generates a minimal, valid PDF 1.4 document in pure TypeScript containing
 * only anonymous aggregate statistics (no personal names or phone numbers).
 */
export function buildPublicSummaryPdfBlob(stats: StoreStats, generatedDate: string): Blob {
  const escapePdf = (text: string) =>
    text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  const lines: Array<{ text: string; size: number; y: number; bold?: boolean }> = [
    { text: 'Clean Hunza - Public Cleanup Summary', size: 18, y: 750, bold: true },
    { text: 'Tagline: See it, snap it, clean it. | Hunza, Pakistan', size: 10, y: 730 },
    { text: `Generated: ${generatedDate} (Sample & live aggregate data, no personal info)`, size: 9, y: 714 },
    { text: '--------------------------------------------------------------------------', size: 10, y: 698 },
    { text: `Total Reports: ${stats.totalReports}`, size: 13, y: 674, bold: true },
    { text: `Cleaned Spots: ${stats.cleanedCount} (${stats.cleanupRatePercent}% cleanup rate)`, size: 12, y: 654 },
    { text: `Not Cleaned Spots: ${stats.notCleanedCount}`, size: 12, y: 636 },
    { text: `Waiting Approval: ${stats.waitingApprovalCount}`, size: 12, y: 618 },
    { text: `Active Community Volunteers: ${stats.volunteersCount}`, size: 12, y: 600 },
    { text: '--------------------------------------------------------------------------', size: 10, y: 580 },
    { text: 'Spots Needing Help by Village', size: 14, y: 558, bold: true },
  ];

  let y = 536;
  if (stats.spotsNeedingHelpByVillage.length === 0) {
    lines.push({ text: 'All reported villages are currently clean!', size: 11, y });
  } else {
    for (const row of stats.spotsNeedingHelpByVillage.slice(0, 22)) {
      lines.push({
        text: `${row.village}: ${row.notCleaned} not cleaned, ${row.waiting} waiting approval`,
        size: 11,
        y,
      });
      y -= 20;
    }
  }

  const streamOps = [
    'BT',
    ...lines.map((l) => {
      const font = l.bold ? '/F2' : '/F1';
      return `${font} ${l.size} Tf 1 0 0 1 54 ${l.y} Tm (${escapePdf(l.text)}) Tj`;
    }),
    'ET',
  ].join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamOps.length} >>\nstream\n${streamOps}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}
