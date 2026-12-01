import { API_BASE } from './api';
import { money } from './format';

const NAVY = [11, 18, 32];
const GOLD = [245, 158, 11];
const INDIGO = [79, 70, 229];

function wrap(doc, text, width) {
  return doc.splitTextToSize(String(text || ''), width);
}

/** Course syllabus + fee summary as a branded A4 PDF. */
export async function downloadSyllabus(course, track = 'With Placements') {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 124, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 120, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('CHARDHO ASPIRE INSTITUTE', margin, 52);
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text('HINDUPUR CAREER & TECHNOLOGY CAMPUS · CHARDHO LLP', margin, 72);
  doc.text('Lakshmi Nagar, Muddireddypalli, Hindupur. AP 515201 · +91 94926 20142', margin, 88);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.text('PROGRAM GUIDE & FEE SUMMARY', margin, 110);

  let cursor = 158;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  wrap(doc, course.title, pageWidth - margin * 2).forEach((line) => {
    doc.text(line, margin, cursor);
    cursor += 26;
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${course.category} · ${course.duration} · Lead mentor ${course.instructor}`,
    margin,
    cursor,
  );
  cursor += 24;

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, cursor, pageWidth - margin, cursor);
  cursor += 26;

  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);
  wrap(doc, course.summary, pageWidth - margin * 2).forEach((line) => {
    doc.text(line, margin, cursor);
    cursor += 16;
  });

  cursor += 12;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, cursor, pageWidth - margin * 2, 52, 10, 10, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text('FEE TRACKS', margin + 16, cursor + 20);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(
    `With Placements: ${money(course.withPlacements)}     ·     Without Placements: ${money(course.withoutPlacements)}`,
    margin + 16,
    cursor + 38,
  );
  cursor += 78;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('Syllabus', margin, cursor);
  cursor += 20;

  doc.setFontSize(10);
  const modules = course.modules?.length ? course.modules : ['Detailed syllabus available at the campus front desk.'];
  modules.forEach((module, index) => {
    if (cursor > 780) {
      doc.addPage();
      cursor = 60;
    }
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(79, 70, 229);
    doc.text(String(index + 1).padStart(2, '0'), margin, cursor);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const lines = wrap(doc, module, pageWidth - margin * 2 - 26);
    lines.forEach((line, lineIndex) => {
      doc.text(line, margin + 26, cursor + lineIndex * 14);
    });
    cursor += lines.length * 14 + 8;
  });

  if (cursor > 740) {
    doc.addPage();
    cursor = 60;
  }
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, cursor + 8, pageWidth - margin, cursor + 8);
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Chosen track: ${track} · Fees and batch timings confirmed at counselling · Verify any credential on the campus verification page`,
    margin,
    cursor + 24,
  );

  doc.save(`chardho-${course.id}-syllabus.pdf`);
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function certificateQrDataUrl(credentialId) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(
      `${API_BASE}/api/certificates/${encodeURIComponent(credentialId)}/qr?format=png`,
      { signal: controller.signal },
    );
    if (!response.ok) return null;
    return await blobToDataUrl(await response.blob());
  } catch {
    // A certificate PDF is still valid without the graphic; the serial and
    // verification URL remain printed on it.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Completion certificate (landscape) with serial number and verification QR. */
export async function downloadCertificate(credential) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  doc.setFillColor(253, 252, 248);
  doc.rect(0, 0, width, height, 'F');
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(6);
  doc.rect(24, 24, width - 48, height - 48);
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(1.5);
  doc.rect(38, 38, width - 76, height - 76);

  doc.setFillColor(...NAVY);
  doc.roundedRect(width / 2 - 190, 58, 380, 32, 16, 16, 'F');
  doc.setTextColor(251, 191, 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('CHARDHO ASPIRE INSTITUTE · HINDUPUR', width / 2, 79, { align: 'center' });

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('AN INITIATIVE BY CHARDHO LLP · LAKSHMI NAGAR, HINDUPUR, AP 515201', width / 2, 108, {
    align: 'center',
  });

  doc.setTextColor(15, 23, 42);
  doc.setFont('times', 'bold');
  doc.setFontSize(32);
  doc.text('CERTIFICATE OF COMPLETION', width / 2, 158, { align: 'center' });

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105);
  doc.text('This proud distinction is hereby conferred upon', width / 2, 196, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(30);
  doc.setTextColor(29, 78, 216);
  doc.text(credential.studentName || 'Student', width / 2, 246, { align: 'center' });

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(1.5);
  doc.line(width / 2 - 170, 258, width / 2 + 170, 258);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(51, 65, 85);
  doc.text(
    'for successfully completing all laboratory evaluations, capstone reviews and industry standards in',
    width / 2,
    288,
    { align: 'center' },
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text(credential.course || '', width / 2, 322, { align: 'center' });

  doc.setFillColor(...GOLD);
  doc.circle(width / 2, 424, 32, 'F');
  doc.setDrawColor(254, 243, 199);
  doc.setLineWidth(2);
  doc.circle(width / 2, 424, 26, 'S');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('CHARDHO', width / 2, 421, { align: 'center' });
  doc.text('VERIFIED', width / 2, 432, { align: 'center' });

  const serial = credential.serialNumber || credential.credentialId;
  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.text(`Serial No: ${serial}`, 78, 404);
  doc.setFontSize(9.5);
  doc.text(`Credential ID: ${credential.credentialId}`, 78, 420);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Issued: ${credential.issuedOn}`, 78, 436);
  doc.text(`Standing: ${credential.grade}`, 78, 450);
  doc.text('Scan the QR or verify online at the Chardho portal', 78, 464);

  const qrImage = await certificateQrDataUrl(credential.credentialId);
  if (qrImage) {
    const qrSize = 66;
    const qrX = width / 2 - 104;
    const qrY = 376;
    doc.addImage(qrImage, 'PNG', qrX, qrY, qrSize, qrSize);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.8);
    doc.rect(qrX, qrY, qrSize, qrSize);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text('SCAN TO VERIFY', qrX + qrSize / 2, qrY + qrSize + 12, { align: 'center' });
  }

  doc.setFont('times', 'italic');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('Director & Lead Mentor', width - 172, 424, { align: 'center' });
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.8);
  doc.line(width - 258, 432, width - 86, 432);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('CHARDHO LLP · HINDUPUR CAMPUS', width - 172, 448, { align: 'center' });

  const fileName = String(credential.serialNumber || credential.credentialId).replace(/[^A-Z0-9-]/gi, '');
  doc.save(`${fileName}-certificate.pdf`);
}
