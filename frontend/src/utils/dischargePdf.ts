import { jsPDF } from 'jspdf';

/**
 * Shape of the discharge data used to render the 1-page PDF.
 * Matches the 4-block payload structure used across the app.
 */
export interface DischargePdfData {
  qr_activation_token?: string;
  patient_profile: {
    mrn: string;
    full_name: string;
    synthetic_ic: string;
    preferred_language: 'ms' | 'en';
    caregiver_name: string;
    caregiver_phone: string;
  };
  encounter: {
    hospital_source?: string;
    department: string;
    doctor_name: string;
    diagnosis: string;
    discharge_timestamp: string;
  };
  medications: Array<{
    reg_no: string;
    mdc_code: string;
    product_name: string;
    generic_name: string;
    dose_per_intake: string;
    frequency_per_day: number;
    meal_instruction: string;
    schedule_times: string[];
    duration_days: number;
    total_pills_dispensed: number;
    diagnosis?: string;
  }>;
  appointments: {
    farmasi_refill_date: string;
    doctor_tca_date: string;
    fasting_required: boolean;
    doctor_remarks: string;
  };
}

const PAGE_WIDTH = 210; // A4 width in mm
const MARGIN = 12;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const BOTTOM_LIMIT = 285;

function cleanHospitalName(name?: string): string {
  return (name || 'HOSPITAL CYBERJAYA').replace(/\s*\(MOCK HIS\)/i, '');
}

/**
 * Generates a 1-page A4 Discharge Summary PDF (Bahasa Melayu)
 * containing all 4 blocks. Truncates gracefully if content overflows.
 */
export function generateDischargePdf(data: DischargePdfData): Blob {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  let y = 14;

  // --- Document Header ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(30, 58, 138);
  doc.text(cleanHospitalName(data.encounter.hospital_source), MARGIN, y);

  y += 6;
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('RINGKASAN DISCAJ & e-PRESKRIPSI', MARGIN, y);

  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Tarikh Discaj: ${data.encounter.discharge_timestamp}`, MARGIN, y);

  y += 3;
  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(0.5);
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
  y += 6;

  const sectionTitle = (title: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 58, 138);
    doc.text(title, MARGIN, y);
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, y + 1.5, PAGE_WIDTH - MARGIN, y + 1.5);
    y += 6;
  };

  const field = (label: string, value: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const labelW = doc.getTextWidth(`${label}: `);
    doc.text(`${label}:`, MARGIN, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    // Wrap long values onto the same line-block
    const lines = doc.splitTextToSize(value || '-', CONTENT_WIDTH - labelW);
    doc.text(lines, MARGIN + labelW, y);
    y += lines.length * 4;
  };

  const compactField = (label: string, value: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    const labelW = doc.getTextWidth(`${label}: `);
    doc.text(`${label}:`, MARGIN + 2, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(value || '-', MARGIN + 2 + labelW, y);
    y += 3.8;
  };

  // --- BLOCK 1: Patient & Caregiver Profile ---
  sectionTitle('1. MAKLUMAT PESAKIT & PENJAGA');
  field('MRN', data.patient_profile.mrn);
  field('Nama Penuh', data.patient_profile.full_name);
  field('No. IC Sintetik', data.patient_profile.synthetic_ic);
  field(
    'Bahasa Pilihan',
    data.patient_profile.preferred_language === 'ms' ? 'Bahasa Melayu (ms)' : 'Bahasa Inggeris (en)'
  );
  field('Nama Penjaga', data.patient_profile.caregiver_name || '-');
  field('Telefon Penjaga', data.patient_profile.caregiver_phone || '-');
  y += 2;

  // --- BLOCK 2: Clinical Encounter ---
  sectionTitle('2. RAWATAN KLINIKAL');
  field('Jabatan', data.encounter.department);
  field('Doktor', data.encounter.doctor_name);
  field('Diagnosis', data.encounter.diagnosis);
  y += 2;

  // --- BLOCK 3: Prescribed Medications ---
  sectionTitle('3. UBATAN YANG DIPRESKRIPSI (NPRA / KKM)');
  const maxMeds = 4; // keep to 1 page
  const meds = data.medications.slice(0, maxMeds);

  meds.forEach((med, i) => {
    if (y > BOTTOM_LIMIT - 14) return; // stop before overflow

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`Ubatan #${i + 1}: ${med.product_name} (${med.generic_name})`, MARGIN, y);
    y += 3.8;

    compactField('No. Pendaftaran', med.reg_no);
    compactField('MDC', med.mdc_code);
    compactField(
      'Dos',
      `${med.dose_per_intake} | ${med.frequency_per_day}x/sehari | ${med.schedule_times.join(', ')} (${med.meal_instruction})`
    );
    compactField(
      'Tempoh / Jumlah',
      `${med.duration_days} hari | ${med.total_pills_dispensed} biji`
    );
    if (med.diagnosis) {
      compactField('Diagnosis', med.diagnosis);
    }
    y += 1.5;
  });

  if (data.medications.length > maxMeds) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `... ${data.medications.length - maxMeds} ubatan tambahan tidak dipaparkan (had 1 halaman).`,
      MARGIN,
      y
    );
    y += 5;
  }
  y += 1;

  // --- BLOCK 4: Follow-Up & Remarks ---
  sectionTitle('4. JADUAL SUSULAN & CATATAN DOKTOR');
  compactField('Tarikh Ambil Ubat Susulan (Farmasi)', data.appointments.farmasi_refill_date);
  compactField('Tarikh Jumpa Doktor (TCA)', data.appointments.doctor_tca_date);
  compactField('Perlu Berpuasa', data.appointments.fasting_required ? 'Ya' : 'Tidak');
  field('Catatan Doktor', data.appointments.doctor_remarks);

  // --- Footer: QR token ---
  if (y < BOTTOM_LIMIT - 6 && data.qr_activation_token) {
    y += 3;
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.2);
    doc.setLineDashPattern([1, 1], 0);
    doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
    doc.setLineDashPattern([], 0);
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Token Pengaktifan QR:', MARGIN, y);
    doc.setFont('courier', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(data.qr_activation_token, MARGIN + 36, y);
  }

  return doc.output('blob');
}
