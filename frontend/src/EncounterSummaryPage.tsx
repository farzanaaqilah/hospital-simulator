import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { generateDischargePdf } from './utils/dischargePdf';
import { sendDischargePdfToEUbat } from './api/eUbatClient';

const API_BASE = 'https://hospital-simulator-backend.vercel.app';


interface DischargeData {
  id?: string;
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

// Tukar mana-mana timestamp ISO (termasuk UTC Z) kepada Waktu Malaysia (+08:00) yang tepat
function formatMalaysiaTimestamp(rawTs: string): string {
  if (!rawTs) return '';
  if (rawTs.endsWith('+08:00')) return rawTs;

  const parsed = new Date(rawTs);
  if (Number.isNaN(parsed.getTime())) return rawTs;

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(parsed);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}:${get('second')}+08:00`;
}

function formatReadableMalaysiaDate(rawTs: string): string {
  const parsed = new Date(rawTs);
  if (Number.isNaN(parsed.getTime())) return rawTs;
  return parsed.toLocaleString('ms-MY', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

// Tukar masa 24 jam (cth. 08:00) kepada format 12 jam dengan AM/PM (cth. 8:00 AM)
function formatTime12Hour(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr) || 0;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${period}`;
}

export default function EncounterSummaryPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const stateObj = location.state as { dischargeData?: DischargeData } | DischargeData | null;
  const fromRouter =
    stateObj && 'dischargeData' in stateObj && stateObj.dischargeData
      ? stateObj.dischargeData
      : (stateObj as DischargeData | null);

  const saved = localStorage.getItem('latest_discharge');
  const parsedSaved: DischargeData | null = saved ? JSON.parse(saved) : null;

  const initialData: DischargeData | null = fromRouter?.patient_profile
    ? {
        ...fromRouter,
        id: fromRouter.qr_activation_token || fromRouter.encounter.discharge_timestamp,
        encounter: {
          ...fromRouter.encounter,
          discharge_timestamp: formatMalaysiaTimestamp(fromRouter.encounter.discharge_timestamp),
        },
      }
    : parsedSaved?.patient_profile
      ? {
          ...parsedSaved,
          id: parsedSaved.qr_activation_token || 'latest-local',
          encounter: {
            ...parsedSaved.encounter,
            discharge_timestamp: formatMalaysiaTimestamp(parsedSaved.encounter.discharge_timestamp),
          },
        }
      : null;

  const [historyList, setHistoryList] = useState<DischargeData[]>(initialData ? [initialData] : []);
  const [data, setData] = useState<DischargeData | null>(initialData);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(true);

  // Status penghantaran PDF ke E-Ubat
  const [isSendingPdf, setIsSendingPdf] = useState<boolean>(false);
  const [pdfUploadStatus, setPdfUploadStatus] = useState<
    { type: 'success' | 'error'; text: string } | null
  >(null);

    useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/patients`)
      .then((res) => res.json())
      .then((patients) => {
        if (cancelled || !Array.isArray(patients)) return;

        const allDischarges: DischargeData[] = [];

        patients.forEach((p: Record<string, unknown>) => {
          const rxRows = Array.isArray(p.prescribed_medications)
            ? (p.prescribed_medications as Array<Record<string, unknown>>)
            : [];

          if (rxRows.length === 0) return;

          const encounterMap = new Map<string, Array<Record<string, unknown>>>();
          rxRows.forEach((rx) => {
            const key =
              (rx.qr_activation_token as string) ||
              (rx.discharge_timestamp as string) ||
              (rx.created_at as string) ||
              String(rx.id);
            const list = encounterMap.get(key) || [];
            list.push(rx);
            encounterMap.set(key, list);
          });

          encounterMap.forEach((rows, key) => {
            const first = rows[0];
            const doctorInfo = (first.doctors as { doctor_name?: string; department?: string }) || {};
            const rawTs = String(first.discharge_timestamp || first.created_at || '');

            allDischarges.push({
              id: `${p.mrn}-${key}`,
              qr_activation_token: (first.qr_activation_token as string) || undefined,
              patient_profile: {
                mrn: String(p.mrn || ''),
                full_name: String(p.full_name || ''),
                synthetic_ic: String(p.synthetic_ic || ''),
                preferred_language: (p.preferred_language as 'ms' | 'en') || 'ms',
                caregiver_name: String(p.caregiver_name || ''),
                caregiver_phone: String(p.caregiver_phone || ''),
              },
              encounter: {
                hospital_source: String(first.hospital_source || 'HOSPITAL CYBERJAYA').replace(
                  /\s*\(MOCK HIS\)/i,
                  ''
                ),
                department: doctorInfo.department || 'Klinik Perubatan Am (MOPD)',
                doctor_name: doctorInfo.doctor_name || 'Doktor Yang Merawat',
                diagnosis: String(first.diagnosis || '-'),
                discharge_timestamp: formatMalaysiaTimestamp(rawTs),
              },
              medications: rows.map((r) => ({
                reg_no: String(r.reg_no || ''),
                mdc_code: String(r.mdc_code || ''),
                product_name: String(r.product_name || ''),
                generic_name: String(r.generic_name || ''),
                dose_per_intake: String(r.dose_per_intake || '1 biji'),
                frequency_per_day: Number(r.frequency_per_day) || 1,
                meal_instruction: String(r.meal_instruction || ''),
                schedule_times: Array.isArray(r.schedule_times) ? (r.schedule_times as string[]) : [],
                duration_days: Number(r.duration_days) || 30,
                total_pills_dispensed: Number(r.total_pills_dispensed) || 30,
                diagnosis: String(r.diagnosis || ''),
              })),
              appointments: {
                farmasi_refill_date: String(first.farmasi_refill_date || '-'),
                doctor_tca_date: String(first.doctor_tca_date || '-'),
                fasting_required: Boolean(first.fasting_required),
                doctor_remarks: String(first.doctor_remarks || '-'),
              },
            });
          });
        });

        allDischarges.sort((a, b) =>
          b.encounter.discharge_timestamp.localeCompare(a.encounter.discharge_timestamp)
        );

                if (allDischarges.length > 0) {
          setHistoryList(allDischarges);
          if (!fromRouter?.patient_profile) {
            setData(allDischarges[0]);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredHistory = historyList.filter((item) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      item.patient_profile.full_name.toLowerCase().includes(q) ||
      item.patient_profile.mrn.toLowerCase().includes(q) ||
      item.patient_profile.synthetic_ic.toLowerCase().includes(q) ||
      item.encounter.diagnosis.toLowerCase().includes(q)
    );
  });

  const formatLanguageLabel = (lang: string) =>
    lang === 'ms' ? 'Bahasa Melayu (ms)' : 'Bahasa Inggeris (en)';

  const cleanHospitalName = (
    data?.encounter.hospital_source || 'HOSPITAL CYBERJAYA'
  ).replace(/\s*\(MOCK HIS\)/i, '');

  const normalizedDischargeData: DischargeData | null = data
    ? {
        ...data,
        encounter: {
          ...data.encounter,
          hospital_source: cleanHospitalName,
          discharge_timestamp: formatMalaysiaTimestamp(data.encounter.discharge_timestamp),
        },
      }
    : null;

  const handleSendPdfToEUbat = async () => {
    if (!normalizedDischargeData) return;
    setIsSendingPdf(true);
    setPdfUploadStatus(null);
    try {
      const pdfBlob = generateDischargePdf(normalizedDischargeData);
      const result = await sendDischargePdfToEUbat(
        pdfBlob,
        normalizedDischargeData.patient_profile.mrn
      );
      setPdfUploadStatus({
        type: 'success',
        text: `PDF berjaya dihantar ke E-Ubat (HTTP ${result.status}).`,
      });
    } catch (err) {
      setPdfUploadStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghantar PDF ke E-Ubat',
      });
    } finally {
      setIsSendingPdf(false);
    }
  };

  return (
    <div style={{ maxWidth: 1180, margin: '2rem auto', padding: '0 1rem', fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 12mm; }
          .no-print { display: none !important; }
          html, body, #root {
            background: #ffffff !important;
            color: #0f172a !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .summary-layout {
            display: block !important;
          }
          .print-sheet {
            border: none !important;
            padding: 0 !important;
            box-shadow: none !important;
            max-width: 100% !important;
          }
        }
      `}</style>

      {/* Bar Tindakan Atas (Tema Biru) */}
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
        <button
          onClick={() => navigate('/')}
          style={{
            padding: '0.55rem 1rem',
            border: '1px solid #2563eb',
            background: '#eff6ff',
            color: '#2563eb',
            borderRadius: 6,
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          ← Kembali ke Borang Discaj
        </button>

        {normalizedDischargeData && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => window.print()}
              style={{
                padding: '0.55rem 1.15rem',
                border: 'none',
                background: '#2563eb',
                color: '#ffffff',
                borderRadius: 6,
                cursor: 'pointer',
                fontWeight: 700,
              }}
            >
              Cetak / Simpan PDF
            </button>
            <button
              onClick={handleSendPdfToEUbat}
              disabled={isSendingPdf}
              style={{
                padding: '0.55rem 1.15rem',
                border: '1px solid #0d9488',
                background: isSendingPdf ? '#94a3b8' : '#0d9488',
                color: '#ffffff',
                borderRadius: 6,
                cursor: isSendingPdf ? 'not-allowed' : 'pointer',
                fontWeight: 700,
              }}
            >
              {isSendingPdf ? 'Menghantar PDF ke E-Ubat...' : 'Hantar PDF ke E-Ubat'}
            </button>
            <button
              onClick={() =>
                navigate('/partner', {
                  state: { dischargeData: normalizedDischargeData },
                })
              }
              style={{
                padding: '0.55rem 1rem',
                border: '1px solid #1e3a8a',
                background: '#1e3a8a',
                color: '#ffffff',
                borderRadius: 6,
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              Hantar ke Rakan Kongsi →
            </button>
          </div>
        )}
      </div>

      {/* Sepanduk status muatan naik E-Ubat */}
      {pdfUploadStatus && (
        <div
          className="no-print"
          style={{
            marginBottom: '1.25rem',
            padding: '0.85rem 1rem',
            borderRadius: 8,
            border: `1px solid ${pdfUploadStatus.type === 'success' ? '#10b981' : '#ef4444'}`,
            background: pdfUploadStatus.type === 'success' ? '#ecfdf5' : '#fef2f2',
            color: pdfUploadStatus.type === 'success' ? '#065f46' : '#991b1b',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          {pdfUploadStatus.type === 'success' ? '✅ ' : '❌ '}
          {pdfUploadStatus.text}
        </div>
      )}

      {/* Grid Berpecah: Kiri = Pemilih Sejarah Pesakit, Kanan = Templat PDF Boleh Cetak */}
      <div
        className="summary-layout"
        style={{
          display: 'grid',
          gridTemplateColumns: '320px 1fr',
          gap: '1.25rem',
          alignItems: 'start',
        }}
      >
        {/* PANEL KIRI: Sejarah Discaj Pesakit Berterusan */}
        <div
          className="no-print"
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderTop: '4px solid #2563eb',
            borderRadius: 8,
            padding: '1rem',
          }}
        >
          <h3 style={{ margin: '0 0 0.35rem', fontSize: '1rem', color: '#2563eb' }}>
            Sejarah Discaj Pesakit ({historyList.length})
          </h3>
          <p style={{ margin: '0 0 0.75rem', fontSize: '0.8rem', color: '#475569' }}>
            Pilih mana-mana pesakit di bawah untuk melihat atau mencetak PDF. Rekod disimpan secara kekal.
          </p>

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama, MRN, IC..."
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '0.5rem 0.65rem',
              borderRadius: 6,
              border: '1px solid #cbd5e1',
              fontSize: '0.85rem',
              marginBottom: '0.75rem',
              color: '#0f172a',
              background: '#ffffff',
            }}
          />

          <div style={{ maxHeight: 540, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {isLoadingHistory ? (
              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Memuatkan sejarah pesakit...</div>
            ) : filteredHistory.length === 0 ? (
              <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Tiada rekod yang sepadan dijumpai.</div>
            ) : (
              filteredHistory.map((item) => {
                const isSelected = item.id === normalizedDischargeData?.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setPdfUploadStatus(null);
                      setData(item);
                    }}
                    style={{
                      padding: '0.65rem 0.75rem',
                      borderRadius: 6,
                      border: isSelected ? '2px solid #2563eb' : '1px solid #e2e8f0',
                      backgroundColor: isSelected ? '#eff6ff' : '#f8fafc',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a' }}>
                      {item.patient_profile.full_name}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#1d4ed8', fontWeight: 600 }}>
                      {item.patient_profile.mrn} • {item.medications.length} ubatan
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#475569', marginTop: 2 }}>
                      {item.encounter.diagnosis}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: 2 }}>
                      {formatReadableMalaysiaDate(item.encounter.discharge_timestamp)} (MYT)
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* PANEL KANAN: Templat Discaj Hospital Boleh Cetak */}
        {!normalizedDischargeData ? (
          <div
            style={{
              border: '1px solid #cbd5e1',
              borderRadius: 8,
              padding: '2rem',
              background: '#ffffff',
              color: '#475569',
            }}
          >
            {isLoadingHistory
              ? 'Memuatkan ringkasan discaj...'
              : 'Tiada rekod discaj dipilih. Sila hantar rekod discaj daripada borang utama.'}
          </div>
        ) : (
          <div
            className="print-sheet"
            style={{
              border: '1px solid #cbd5e1',
              borderTop: '4px solid #2563eb',
              borderRadius: 8,
              padding: '2rem 2.25rem',
              background: '#ffffff',
              color: '#0f172a',
              fontSize: '11pt',
              lineHeight: 1.5,
              textAlign: 'left',
            }}
          >
            {/* Pengepala Dokumen */}
            <div style={{ borderBottom: '2px solid #1e3a8a', paddingBottom: '0.75rem', marginBottom: '1.25rem' }}>
              <h1 style={{ margin: '0 0 4px', fontSize: '15pt', fontWeight: 700, color: '#1e3a8a' }}>
                {cleanHospitalName}
              </h1>
              <h2 style={{ margin: '0 0 6px', fontSize: '11.5pt', fontWeight: 700, color: '#0f172a' }}>
                RINGKASAN DISCAJ &amp; e-PRESKRIPSI
              </h2>
              <p style={{ margin: 0, fontSize: '10.5pt', color: '#0f172a' }}>
                <strong>Tarikh Discaj:</strong> {normalizedDischargeData.encounter.discharge_timestamp}
              </p>
            </div>

            {/* 1. Patient & Caregiver Profile */}
            <div style={{ marginBottom: '1.25rem' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '11pt', fontWeight: 700, color: '#1e3a8a', borderBottom: '1px solid #94a3b8', paddingBottom: 3 }}>
                1. MAKLUMAT PESAKIT &amp; PENJAGA
              </h3>
              <p style={{ margin: '3px 0' }}><strong>MRN:</strong> {normalizedDischargeData.patient_profile.mrn}</p>
              <p style={{ margin: '3px 0' }}><strong>Nama Penuh:</strong> {normalizedDischargeData.patient_profile.full_name}</p>
              <p style={{ margin: '3px 0' }}><strong>No. IC Sintetik:</strong> {normalizedDischargeData.patient_profile.synthetic_ic}</p>
              <p style={{ margin: '3px 0' }}>
                <strong>Bahasa Pilihan:</strong>{' '}
                {formatLanguageLabel(normalizedDischargeData.patient_profile.preferred_language)}
              </p>
              <p style={{ margin: '3px 0' }}>
                <strong>Nama Penjaga:</strong> {normalizedDischargeData.patient_profile.caregiver_name || '-'} |{' '}
                <strong>Telefon:</strong> {normalizedDischargeData.patient_profile.caregiver_phone || '-'}
              </p>
            </div>

            {/* 2. Clinical Encounter */}
            <div style={{ marginBottom: '1.25rem' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '11pt', fontWeight: 700, color: '#1e3a8a', borderBottom: '1px solid #94a3b8', paddingBottom: 3 }}>
                2. RAWATAN KLINIKAL
              </h3>
              <p style={{ margin: '3px 0' }}><strong>Jabatan:</strong> {normalizedDischargeData.encounter.department}</p>
              <p style={{ margin: '3px 0' }}><strong>Doktor:</strong> {normalizedDischargeData.encounter.doctor_name}</p>
              <p style={{ margin: '3px 0' }}><strong>Diagnosis:</strong> {normalizedDischargeData.encounter.diagnosis}</p>
            </div>

            {/* 3. Prescribed Medications (NPRA / KKM) */}
            <div style={{ marginBottom: '1.25rem' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '11pt', fontWeight: 700, color: '#1e3a8a', borderBottom: '1px solid #94a3b8', paddingBottom: 3 }}>
                3. UBATAN YANG DIPRESKRIPSI (NPRA / KKM)
              </h3>
              {normalizedDischargeData.medications.map((med, i) => (
                <div key={i} style={{ marginBottom: '10px' }}>
                  <p style={{ margin: '2px 0' }}>
                    - <strong>{med.product_name}</strong> ({med.generic_name})
                  </p>
                  <p style={{ margin: '2px 0 2px 14px', fontSize: '10.5pt' }}>
                    No. Pendaftaran: {med.reg_no} | MDC: {med.mdc_code}
                  </p>
                                    <p style={{ margin: '2px 0 2px 14px', fontSize: '10.5pt' }}>
                    Dos: {med.dose_per_intake} | Kekerapan: {med.frequency_per_day}x sehari | Masa:{' '}
                    {med.schedule_times.map(formatTime12Hour).join(', ')} ({med.meal_instruction})
                  </p>
                  <p style={{ margin: '2px 0 2px 14px', fontSize: '10.5pt' }}>
                    Tempoh: {med.duration_days} hari | Jumlah Bekalan: {med.total_pills_dispensed} biji
                  </p>
                </div>
              ))}
            </div>

            {/* 4. Follow-Up & Doctor Remarks */}
            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: '11pt', fontWeight: 700, color: '#1e3a8a', borderBottom: '1px solid #94a3b8', paddingBottom: 3 }}>
                4. JADUAL SUSULAN &amp; CATATAN DOKTOR
              </h3>
              <p style={{ margin: '3px 0' }}>
                <strong>Tarikh Ambil Ubat Susulan (Farmasi):</strong>{' '}
                {normalizedDischargeData.appointments.farmasi_refill_date}
              </p>
              <p style={{ margin: '3px 0' }}>
                <strong>Tarikh Jumpa Doktor (TCA):</strong>{' '}
                {normalizedDischargeData.appointments.doctor_tca_date}
              </p>
              <p style={{ margin: '3px 0' }}>
                <strong>Perlu Berpuasa:</strong>{' '}
                {normalizedDischargeData.appointments.fasting_required ? 'Ya' : 'Tidak'}
              </p>
              <p style={{ margin: '3px 0' }}>
                <strong>Catatan Doktor:</strong> {normalizedDischargeData.appointments.doctor_remarks}
              </p>
            </div>

                      </div>
        )}
      </div>
    </div>
  );
}
