import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  translateDepartment,
  translateDisease,
  translateMealInstruction,
} from '../utils/translations';

const API_BASE = 'https://hospital-simulator-backend.vercel.app';

// --- Jenis (Types) ---

interface PatientOption {
  mrn: string;
  full_name: string;
  synthetic_ic: string;
  preferred_language: 'ms' | 'en';
  caregiver_name: string;
  caregiver_phone: string;
}

interface DoctorOption {
  id: string;
  doctor_name: string;
  department: string;
}

interface DiseaseOption {
  id: string;
  icd10_code: string;
  disease_name: string;
  department: string;
}

interface MedicationCatalogItem {
  id: string;
  reg_no: string;
  mdc_code: string;
  product_name: string;
  generic_name: string;
  dose_per_intake?: string;
  frequency_per_day?: number;
  meal_instruction?: string;
  schedule_times?: string[];
}

interface PrescribedMedication {
  medication_id?: string;
  reg_no: string;
  mdc_code: string;
  product_name: string;
  generic_name: string;
  dose_per_intake: string;
  frequency_per_day: number;
  meal_instruction: string;
  schedule_times: string[];
  diagnosis: string;
  duration_days: number;
  total_pills_dispensed: number;
}

// Pembantu: Jana rentetan ISO Waktu Malaysia (+08:00) yang tepat ketika dicetuskan
function getMalaysiaISOString(offsetDays = 0): string {
  const target = new Date(Date.now() + offsetDays * 86400000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(target);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}:${get('second')}+08:00`;
}

function getMalaysiaDateOnly(offsetDays = 0): string {
  return getMalaysiaISOString(offsetDays).slice(0, 10);
}

// Tukar masa 24 jam (cth. 08:00) kepada format 12 jam dengan AM/PM (cth. 8:00 AM)
function formatTime12Hour(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr) || 0;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${period}`;
}

const EMPTY_MEDICATION: PrescribedMedication = {
  reg_no: '',
  mdc_code: '',
  product_name: '',
  generic_name: '',
  dose_per_intake: '1 biji',
  frequency_per_day: 1,
  meal_instruction: 'Selepas makan',
  schedule_times: ['08:00'],
  diagnosis: '',
  duration_days: 30,
  total_pills_dispensed: 30,
};

// --- Gaya Tema Biru ---

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: 880,
    margin: '2rem auto',
    padding: '0 1rem 3rem',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    color: '#0f172a',
  },
  header: {
    background: '#2563eb',
    color: '#ffffff',
    padding: '1.25rem 1.5rem',
    borderRadius: 10,
    marginBottom: '1.5rem',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '1rem',
  },
  headerNavBtn: {
    padding: '0.55rem 0.95rem',
    background: '#eff6ff',
    color: '#1d4ed8',
    border: 'none',
    borderRadius: 6,
    fontSize: '0.85rem',
    fontWeight: 700,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  card: {
    background: '#ffffff',
    border: '1px solid #cbd5e1',
    borderTop: '4px solid #2563eb',
    borderRadius: 8,
    padding: '1.25rem',
    marginBottom: '1.25rem',
  },
  cardTitle: {
    margin: '0 0 1rem',
    fontSize: '1.05rem',
    color: '#2563eb',
    fontWeight: 700,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '0.85rem',
  },
  label: {
    display: 'flex',
    flexDirection: 'column',
    fontSize: '0.85rem',
    fontWeight: 600,
    color: '#334155',
    gap: '0.35rem',
  },
  input: {
    padding: '0.55rem 0.65rem',
    borderRadius: 6,
    border: '1px solid #cbd5e1',
    fontSize: '0.92rem',
    background: '#ffffff',
    color: '#0f172a',
  },
  infoBox: {
    marginTop: '0.85rem',
    padding: '0.75rem 1rem',
    background: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: 6,
    fontSize: '0.88rem',
    lineHeight: 1.6,
  },
  medRow: {
    border: '1px solid #e2e8f0',
    borderRadius: 6,
    padding: '0.9rem',
    marginBottom: '0.75rem',
    background: '#f8fafc',
  },
  btnPrimary: {
    width: '100%',
    padding: '0.9rem',
    background: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 8,
    fontSize: '1rem',
    fontWeight: 700,
    cursor: 'pointer',
  },
  btnSecondary: {
    padding: '0.45rem 0.85rem',
    background: '#eff6ff',
    color: '#2563eb',
    border: '1px solid #2563eb',
    borderRadius: 6,
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  bannerSuccess: {
    marginTop: '1rem',
    padding: '1rem',
    background: '#eff6ff',
    border: '1px solid #2563eb',
    borderRadius: 8,
    color: '#1e3a8a',
  },
  bannerError: {
    marginTop: '1rem',
    padding: '1rem',
    background: '#fef2f2',
    border: '1px solid #ef4444',
    borderRadius: 8,
    color: '#991b1b',
  },
};

export default function HospitalDischargePage() {
  const navigate = useNavigate();

  // Data sebenar daripada Supabase
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientOption | null>(null);
  const [patientSearch, setPatientSearch] = useState<string>('');

  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [diseases, setDiseases] = useState<DiseaseOption[]>([]);
  const [medCatalog, setMedCatalog] = useState<MedicationCatalogItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);

  const filteredPatients = patients.filter((p) => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.full_name.toLowerCase().includes(q) ||
      p.mrn.toLowerCase().includes(q) ||
      p.synthetic_ic.toLowerCase().includes(q)
    );
  });

  // Blok 2: Tidak dipilih secara lalai
  const [department, setDepartment] = useState<string>('');
  const [doctorName, setDoctorName] = useState<string>('');
  const [diagnosis, setDiagnosis] = useState<string>('');

  // Blok 3: Tidak dipilih secara lalai
  const [medications, setMedications] = useState<PrescribedMedication[]>([{ ...EMPTY_MEDICATION }]);

  // Blok 4: Temujanji & Catatan (Tarikh mengikut waktu Malaysia)
  const [farmasiRefillDate, setFarmasiRefillDate] = useState<string>(() => getMalaysiaDateOnly(30));
  const [doctorTcaDate, setDoctorTcaDate] = useState<string>(() => getMalaysiaDateOnly(45));
  const [fastingRequired, setFastingRequired] = useState<boolean>(true);
  const [doctorRemarks, setDoctorRemarks] = useState<string>(
    'Ambil ujian darah 3 hari sebelum TCA; pantau pening kepala.'
  );

  // Status penghantaran
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`${API_BASE}/api/patients`).then((r) => r.json()),
      fetch(`${API_BASE}/api/doctors`).then((r) => r.json()),
      fetch(`${API_BASE}/api/diseases`).then((r) => r.json()),
      fetch(`${API_BASE}/api/medications`).then((r) => r.json()),
    ])
      .then(([patientsRes, doctorsRes, diseasesRes, medsRes]) => {
        if (cancelled) return;
        if (Array.isArray(patientsRes)) {
          setPatients(patientsRes);
          if (patientsRes.length > 0) setSelectedPatient(patientsRes[0]);
        }
        if (Array.isArray(doctorsRes)) setDoctors(doctorsRes);
        if (Array.isArray(diseasesRes)) setDiseases(diseasesRes);
        if (Array.isArray(medsRes)) setMedCatalog(medsRes);
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg('Gagal memuatkan rekod hospital daripada pelayan backend.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingData(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const departments = Array.from(new Set(doctors.map((d) => d.department))).filter(Boolean);
  const filteredDoctors = doctors.filter((d) => d.department === department);

  const handleMedicationSelect = (index: number, regNo: string) => {
    const selected = medCatalog.find((m) => m.reg_no === regNo);
    if (!selected) return;

    const freq = Number(selected.frequency_per_day) || 1;
    const defaultTimes =
      Array.isArray(selected.schedule_times) && selected.schedule_times.length > 0
        ? selected.schedule_times
        : freq === 2
          ? ['08:00', '20:00']
          : freq === 3
            ? ['08:00', '14:00', '20:00']
            : ['08:00'];

    setMedications((prev) =>
      prev.map((item, i) =>
        i === index
          ? {
              ...item,
              medication_id: selected.id,
              reg_no: selected.reg_no,
              mdc_code: selected.mdc_code,
              product_name: selected.product_name,
              generic_name: selected.generic_name,
              dose_per_intake: selected.dose_per_intake || '1 biji',
              frequency_per_day: freq,
              meal_instruction: selected.meal_instruction || 'Selepas makan',
              schedule_times: defaultTimes,
              total_pills_dispensed: item.duration_days * freq,
            }
          : item
      )
    );
  };

  const handleDurationChange = (index: number, days: number) => {
    const safeDays = Math.max(1, days || 1);
    setMedications((prev) =>
      prev.map((item, i) =>
        i === index
          ? {
              ...item,
              duration_days: safeDays,
              total_pills_dispensed: safeDays * item.frequency_per_day,
            }
          : item
      )
    );
  };

    const handleMedDiagnosisChange = (index: number, nextDiag: string) => {
    setMedications((prev) =>
      prev.map((item, i) => (i === index ? { ...item, diagnosis: nextDiag } : item))
    );
  };

    const handleScheduleTimeChange = (
      index: number,
      timeIdx: number,
      hour: number,
      minute: string,
      period: 'AM' | 'PM'
    ) => {
      // Tukar jam 12 (AM/PM) kepada format 24 jam untuk simpanan
      let h = hour % 12;
      if (period === 'PM') h += 12;
      const newTime = `${String(h).padStart(2, '0')}:${minute}`;
      setMedications((prev) =>
        prev.map((item, i) =>
          i === index
            ? {
                ...item,
                schedule_times: item.schedule_times.map((t, ti) => (ti === timeIdx ? newTime : t)),
              }
            : item
        )
      );
    };

  const addMedication = () => {
    setMedications((prev) => [...prev, { ...EMPTY_MEDICATION }]);
  };

  const removeMedication = (index: number) => {
    setMedications((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!selectedPatient) {
      setErrorMsg('Sila pilih pesakit sebelum meneruskan discaj.');
      return;
    }

    if (!department || !doctorName) {
      setErrorMsg('Sila pilih Jabatan dan Doktor Yang Merawat sebelum discaj.');
      return;
    }

    if (medications.some((m) => !m.product_name)) {
      setErrorMsg('Sila pilih Ubatan KKM untuk setiap kemasukan ubatan.');
      return;
    }

    setIsSubmitting(true);

    // Masa tepat Waktu Malaysia (+08:00) dirakam ketika butang Discaj ditekan
    const triggeredAtMalaysiaTime = getMalaysiaISOString();

    const payload = {
      patient_profile: selectedPatient,
      encounter: {
        hospital_source: 'HOSPITAL CYBERJAYA',
        department,
        doctor_name: doctorName,
        diagnosis,
        discharge_timestamp: triggeredAtMalaysiaTime,
      },
      medications,
      appointments: {
        farmasi_refill_date: farmasiRefillDate,
        doctor_tca_date: doctorTcaDate,
        fasting_required: fastingRequired,
        doctor_remarks: doctorRemarks,
      },
    };

    try {
      const res = await fetch(`${API_BASE}/api/discharge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Server error (${res.status})`);
      }

      const savedPayload = {
        ...payload,
        encounter: {
          ...payload.encounter,
          discharge_timestamp: data.discharge_timestamp || triggeredAtMalaysiaTime,
        },
        qr_activation_token: data.qr_activation_token,
      };

            localStorage.setItem('latest_discharge', JSON.stringify(savedPayload));
      setSuccessMsg('Rekod discaj berjaya disimpan! Menghantar PDF ke sistem E-Ubat...');

      setTimeout(() => {
        navigate('/partner', { state: { dischargeData: savedPayload } });
      }, 800);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghantar discaj');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem' }}>Simulator Discaj Hospital</h1>
          <p style={{ margin: '0.25rem 0 0', opacity: 0.9, fontSize: '0.9rem' }}>
            Pilih pesakit, doktor yang merawat, dan ubatan KKM untuk memulakan discaj.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/summary')}
          style={styles.headerNavBtn}
        >
          Sejarah Discaj &amp; PDF →
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        {/* BLOK 1: Profil Pesakit & Penjaga */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Blok 1: Profil Pesakit &amp; Penjaga</h2>

          <label style={styles.label}>
            Cari Pesakit (Nama, MRN atau IC):
            <input
              type="text"
              style={styles.input}
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              placeholder="Taip nama, MRN-2026-..., atau IC..."
            />
          </label>

          <div style={{ fontSize: '0.8rem', color: '#475569', margin: '0.4rem 0 0.6rem' }}>
            Memaparkan <strong>{filteredPatients.length}</strong> daripada <strong>{patients.length}</strong> pesakit
          </div>

          <div
            style={{
              maxHeight: 170,
              overflowY: 'auto',
              border: '1px solid #cbd5e1',
              borderRadius: 6,
              background: '#ffffff',
            }}
          >
            {isLoadingData ? (
              <div style={{ padding: '0.75rem', fontSize: '0.88rem', color: '#64748b' }}>
                Memuatkan senarai pesakit daripada pangkalan data...
              </div>
            ) : filteredPatients.length === 0 ? (
              <div style={{ padding: '0.75rem', fontSize: '0.88rem', color: '#64748b' }}>
                Tiada pesakit yang sepadan dijumpai.
              </div>
            ) : (
              filteredPatients.map((p) => {
                const isSelected = selectedPatient?.mrn === p.mrn;
                return (
                  <div
                    key={p.mrn}
                    onClick={() => setSelectedPatient(p)}
                    style={{
                      padding: '0.55rem 0.75rem',
                      cursor: 'pointer',
                      borderBottom: '1px solid #e2e8f0',
                      backgroundColor: isSelected ? '#dbeafe' : '#ffffff',
                      fontSize: '0.88rem',
                    }}
                  >
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>
                      {p.full_name} — {p.mrn}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                      IC: {p.synthetic_ic}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {selectedPatient && (
            <div style={styles.infoBox}>
              <div><strong>Dipilih:</strong> {selectedPatient.full_name} ({selectedPatient.mrn})</div>
              <div><strong>IC Sintetik:</strong> {selectedPatient.synthetic_ic}</div>
              <div>
                <strong>Bahasa Pilihan:</strong>{' '}
                {selectedPatient.preferred_language === 'ms' ? 'Bahasa Melayu (ms)' : 'Bahasa Inggeris (en)'}
              </div>
              <div>
                <strong>Penjaga:</strong> {selectedPatient.caregiver_name} ({selectedPatient.caregiver_phone})
              </div>
            </div>
          )}
        </div>

        {/* BLOK 2: Penyakit & Rawatan */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Blok 2: Penyakit &amp; Rawatan</h2>
          <div style={styles.grid}>
            <label style={styles.label}>
              Jabatan / Seksyen:
              <select
                required
                style={styles.input}
                value={department}
                onChange={(e) => {
                  setDepartment(e.target.value);
                  setDoctorName('');
                }}
              >
                                <option value="" disabled>
                  -- Pilih Jabatan / Seksyen --
                </option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {translateDepartment(dept)}
                  </option>
                ))}
              </select>
            </label>

            <label style={styles.label}>
              Doktor Yang Merawat:
              <select
                required
                style={styles.input}
                value={doctorName}
                disabled={!department}
                onChange={(e) => setDoctorName(e.target.value)}
              >
                <option value="" disabled>
                  -- Pilih Doktor Yang Merawat --
                </option>
                {filteredDoctors.map((doc) => (
                  <option key={doc.id} value={doc.doctor_name}>
                    {doc.doctor_name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label style={{ ...styles.label, marginTop: '0.85rem' }}>
            Diagnosis Utama:
            <select
              required
              style={styles.input}
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
            >
              <option value="" disabled>
                -- Pilih Diagnosis Utama --
              </option>
              {diseases.map((d) => (
                <option key={d.id} value={d.disease_name}>
                  {translateDisease(d.disease_name)} ({d.icd10_code})
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* BLOK 3: Ubatan Dipreskripsi (KKM / NPRA) */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Blok 3: Ubatan Dipreskripsi (KKM / NPRA)</h2>
          {medications.map((med, idx) => (
            <div key={idx} style={styles.medRow}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <strong style={{ color: '#0f172a' }}>Ubatan #{idx + 1}</strong>
                {medications.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeMedication(idx)}
                    style={{ ...styles.btnSecondary, borderColor: '#ef4444', color: '#ef4444', background: '#fef2f2' }}
                  >
                    Buang
                  </button>
                )}
              </div>

              <div style={styles.grid}>
                <label style={styles.label}>
                  Ubatan KKM:
                  <select
                    required
                    style={styles.input}
                    value={med.reg_no}
                    onChange={(e) => handleMedicationSelect(idx, e.target.value)}
                  >
                    <option value="" disabled>
                      -- Pilih Ubatan KKM --
                    </option>
                    {medCatalog.map((m) => (
                      <option key={m.id} value={m.reg_no}>
                        {m.product_name}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={styles.label}>
                  Tempoh (Hari):
                  <input
                    type="number"
                    min={1}
                    style={styles.input}
                    value={med.duration_days}
                    onChange={(e) => handleDurationChange(idx, Number(e.target.value))}
                  />
                </label>
              </div>

                            <label style={{ ...styles.label, marginTop: '0.6rem' }}>
                Diagnosis (untuk ubatan ini):
                <select
                  required
                  style={styles.input}
                  value={med.diagnosis}
                  onChange={(e) => handleMedDiagnosisChange(idx, e.target.value)}
                >
                  <option value="" disabled>
                    -- Pilih Diagnosis untuk Ubatan --
                  </option>
                  {diseases.map((d) => (
                    <option key={d.id} value={d.disease_name}>
                      {translateDisease(d.disease_name)}
                    </option>
                  ))}
                </select>
              </label>

                            {med.product_name !== '' && (
                              <>
                                <div style={{ ...styles.grid, marginTop: '0.6rem' }}>
                                  {med.schedule_times.map((time, timeIdx) => {
                                    const h24 = Number(time.split(':')[0]) || 0;
                                    const minute = time.split(':')[1] || '00';
                                    const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
                                    const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
                                    return (
                                      <div key={timeIdx} style={styles.label}>
                                        {med.schedule_times.length > 1 ? `Masa ${timeIdx + 1}:` : 'Masa:'}
                                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                                          <select
                                            required
                                            style={styles.input}
                                            value={hour12}
                                            onChange={(e) =>
                                              handleScheduleTimeChange(
                                                idx,
                                                timeIdx,
                                                Number(e.target.value),
                                                minute,
                                                period
                                              )
                                            }
                                          >
                                            {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                                              <option key={h} value={h}>
                                                {h}
                                              </option>
                                            ))}
                                          </select>
                                          <select
                                            required
                                            style={styles.input}
                                            value={minute}
                                            onChange={(e) =>
                                              handleScheduleTimeChange(
                                                idx,
                                                timeIdx,
                                                hour12,
                                                e.target.value,
                                                period
                                              )
                                            }
                                          >
                                            {['00', '15', '30', '45'].map((m) => (
                                              <option key={m} value={m}>
                                                {m}
                                              </option>
                                            ))}
                                          </select>
                                          <select
                                            required
                                            style={styles.input}
                                            value={period}
                                            onChange={(e) =>
                                              handleScheduleTimeChange(
                                                idx,
                                                timeIdx,
                                                hour12,
                                                minute,
                                                e.target.value as 'AM' | 'PM'
                                              )
                                            }
                                          >
                                            <option value="AM">AM</option>
                                            <option value="PM">PM</option>
                                          </select>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                <div style={{ ...styles.infoBox, marginTop: '0.6rem' }}>
                    <strong>No. Pendaftaran:</strong> {med.reg_no} | <strong>MDC:</strong> {med.mdc_code} |{' '}
                    <strong>Generik:</strong> {med.generic_name}
                    <br />
                                        <strong>Dos:</strong> {med.dose_per_intake}, {med.frequency_per_day}x/sehari (
                                        {translateMealInstruction(med.meal_instruction)}) | <strong>Jadual:</strong>{' '}
                                        {med.schedule_times.map(formatTime12Hour).join(', ')} |{' '}
                                        <strong>Jumlah Pil:</strong> {med.total_pills_dispensed}
                  </div>
                </>
              )}
            </div>
          ))}

          <button type="button" onClick={addMedication} style={styles.btnSecondary}>
            + Tambah Ubatan
          </button>
        </div>

        {/* BLOK 4: Temujanji & Catatan */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Blok 4: Temujanji &amp; Catatan</h2>
          <div style={styles.grid}>
            <label style={styles.label}>
              Tarikh Ambil Ubat Susulan (Farmasi / MyUBAT):
              <input
                type="date"
                required
                style={styles.input}
                value={farmasiRefillDate}
                onChange={(e) => setFarmasiRefillDate(e.target.value)}
              />
            </label>

            <label style={styles.label}>
              Tarikh TCA Doktor:
              <input
                type="date"
                required
                style={styles.input}
                value={doctorTcaDate}
                onChange={(e) => setDoctorTcaDate(e.target.value)}
              />
            </label>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.85rem', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={fastingRequired}
              onChange={(e) => setFastingRequired(e.target.checked)}
            />
            Perlu Berpuasa (Puasa mulai 10 malam sebelumnya)
          </label>

          <label style={{ ...styles.label, marginTop: '0.85rem' }}>
            Catatan Doktor:
            <textarea
              rows={2}
              style={styles.input}
              value={doctorRemarks}
              onChange={(e) => setDoctorRemarks(e.target.value)}
            />
          </label>
        </div>

        <button type="submit" disabled={isSubmitting} style={styles.btnPrimary}>
          {isSubmitting ? 'Menghantar Discaj...' : 'Discaj Pesakit & Mulakan Rawatan'}
        </button>

        {successMsg && (
          <div style={styles.bannerSuccess}>
            <strong>{successMsg}</strong>
          </div>
        )}

        {errorMsg && (
          <div style={styles.bannerError}>
            <strong>Ralat:</strong> {errorMsg}
          </div>
        )}
      </form>
    </div>
  );
}
