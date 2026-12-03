import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

// --- Types ---

interface PatientOption {
  mrn: string;
  full_name: string;
  synthetic_ic: string;
  preferred_language: 'ms' | 'en';
  caregiver_name: string;
  caregiver_phone: string;
}

interface MedicationPreset {
  reg_no: string;
  mdc_code: string;
  product_name: string;
  generic_name: string;
  dose_per_intake: string;
  frequency_per_day: number;
  meal_instruction: string;
  schedule_times: string[];
}

interface PrescribedMedication extends MedicationPreset {
  diagnosis: string;
  duration_days: number;
  total_pills_dispensed: number;
}

// --- Presets ---

const FALLBACK_PATIENTS: PatientOption[] = [
  {
    mrn: 'MRN-2026-0001',
    full_name: 'Aminah binti Abdullah',
    synthetic_ic: '620514-10-5122',
    preferred_language: 'ms',
    caregiver_name: 'Farah binti Ahmad',
    caregiver_phone: '+60123456789',
  },
  {
    mrn: 'MRN-2026-0002',
    full_name: 'Tan Ah Kow',
    synthetic_ic: '580921-07-5311',
    preferred_language: 'en',
    caregiver_name: 'Tan Mei Ling',
    caregiver_phone: '+60198765432',
  },
];

const DOCTORS_BY_DEPARTMENT: Record<string, string[]> = {
  'Jabatan Kardiologi': ['Dr. Nurul Huda', 'Dr. Lim Wei Ming', 'Dr. Faridah Zainal'],
  'Klinik Perubatan Am (MOPD)': [
    'Dr. Siti Aisyah',
    'Dr. Amirul Hakim',
    'Dr. Tan Mei Fen',
    'Dr. Suresh Nair',
  ],
  'Jabatan Nefrologi': ['Dr. Rajesh Kumar', 'Dr. Norazlina Yusof', 'Dr. Kevin Wong'],
};

const DIAGNOSIS_OPTIONS = [
  'Hipertensi & Diabetes Jenis 2',
  'Penyakit Jantung Iskemia',
  'Penyakit Buah Pinggang Kronik Tahap 3',
  'Hiperlipidemia & Hipertensi',
  'Diabetes Jenis 2 & GERD',
];

const KKM_MEDICATIONS: MedicationPreset[] = [
  {
    reg_no: 'MAL19984012AZ',
    mdc_code: 'C08CA01000T1001XX',
    product_name: 'AMLODIPINE 5MG TABLET',
    generic_name: 'Amlodipine Besilate',
    dose_per_intake: '1 biji',
    frequency_per_day: 1,
    meal_instruction: 'Selepas sarapan',
    schedule_times: ['08:00'],
  },
  {
    reg_no: 'MAL19912345X',
    mdc_code: 'A10BA02000T1001XX',
    product_name: 'METFORMIN 500MG TABLET',
    generic_name: 'Metformin Hydrochloride',
    dose_per_intake: '1 biji',
    frequency_per_day: 2,
    meal_instruction: 'Selepas makan',
    schedule_times: ['08:00', '20:00'],
  },
  {
    reg_no: 'MAL20031122AZ',
    mdc_code: 'C10AA05000T1001XX',
    product_name: 'ATORVASTATIN 20MG TABLET',
    generic_name: 'Atorvastatin Calcium',
    dose_per_intake: '1 biji',
    frequency_per_day: 1,
    meal_instruction: 'Sebelum tidur',
    schedule_times: ['22:00'],
  },
];

const EMPTY_MEDICATION: PrescribedMedication = {
  reg_no: '',
  mdc_code: '',
  product_name: '',
  generic_name: '',
  dose_per_intake: '',
  frequency_per_day: 1,
  meal_instruction: '',
  schedule_times: [],
  diagnosis: '',
  duration_days: 30,
  total_pills_dispensed: 30,
};

// --- Blue Theme Styles ---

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

  // Block 1: Patients + Live Search
  const [patients, setPatients] = useState<PatientOption[]>(FALLBACK_PATIENTS);
  const [selectedPatient, setSelectedPatient] = useState<PatientOption>(FALLBACK_PATIENTS[0]);
  const [patientSearch, setPatientSearch] = useState<string>('');

  const filteredPatients = patients.filter((p) => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.full_name.toLowerCase().includes(q) ||
      p.mrn.toLowerCase().includes(q) ||
      p.synthetic_ic.toLowerCase().includes(q)
    );
  });

  // Block 2: Unselected by default
  const [department, setDepartment] = useState<string>('');
  const [doctorName, setDoctorName] = useState<string>('');
  const [diagnosis, setDiagnosis] = useState<string>('');

  // Block 3: Unselected by default
  const [medications, setMedications] = useState<PrescribedMedication[]>([{ ...EMPTY_MEDICATION }]);

  // Block 4: Appointments & Remarks
  const defaultRefill = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const defaultTca = new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10);

  const [farmasiRefillDate, setFarmasiRefillDate] = useState<string>(defaultRefill);
  const [doctorTcaDate, setDoctorTcaDate] = useState<string>(defaultTca);
  const [fastingRequired, setFastingRequired] = useState<boolean>(true);
    const [doctorRemarks, setDoctorRemarks] = useState<string>(
    'Ambil ujian darah 3 hari sebelum TCA; pantau pening kepala.'
  );

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_BASE}/api/patients`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setPatients(data);
          setSelectedPatient(data[0]);
        }
      })
      .catch(() => {
        // Keep FALLBACK_PATIENTS if backend is offline
      });
  }, []);

  const handleMedicationSelect = (index: number, regNo: string) => {
    const preset = KKM_MEDICATIONS.find((m) => m.reg_no === regNo);
    if (!preset) return;

    setMedications((prev) =>
      prev.map((item, i) =>
        i === index
          ? {
              ...preset,
              diagnosis: item.diagnosis,
              duration_days: item.duration_days,
              total_pills_dispensed: item.duration_days * preset.frequency_per_day,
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

        if (!department || !doctorName) {
      setErrorMsg('Sila pilih Jabatan dan Doktor Yang Merawat sebelum discaj.');
      return;
    }

    if (medications.some((m) => !m.product_name)) {
      setErrorMsg('Sila pilih Ubatan KKM untuk setiap kemasukan ubatan.');
      return;
    }

    setIsSubmitting(true);

    const payload = {
      patient_profile: selectedPatient,
      encounter: {
        hospital_source: 'HOSPITAL CYBERJAYA',
        department,
        doctor_name: doctorName,
        diagnosis,
        discharge_timestamp: new Date().toISOString(),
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
        qr_activation_token: data.qr_activation_token,
      };

            localStorage.setItem('latest_discharge', JSON.stringify(savedPayload));
      setSuccessMsg('Rekod discaj berjaya disimpan!');

      setTimeout(() => {
        navigate('/summary', { state: { dischargeData: savedPayload } });
      }, 1000);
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
        {/* BLOCK 1: Patient & Caregiver Profile */}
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

          {/* Match Counter */}
          <div style={{ fontSize: '0.8rem', color: '#475569', margin: '0.4rem 0 0.6rem' }}>
            Memaparkan <strong>{filteredPatients.length}</strong> daripada <strong>{patients.length}</strong> pesakit
          </div>

          {/* Scrollable Results List */}
          <div
            style={{
              maxHeight: 170,
              overflowY: 'auto',
              border: '1px solid #cbd5e1',
              borderRadius: 6,
              background: '#ffffff',
            }}
          >
            {filteredPatients.length === 0 ? (
                            <div style={{ padding: '0.75rem', fontSize: '0.88rem', color: '#64748b' }}>
                Tiada pesakit yang sepadan dijumpai.
              </div>
            ) : (
              filteredPatients.map((p) => {
                const isSelected = p.mrn === selectedPatient.mrn;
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

          {/* Selected Patient Summary Box */}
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
        </div>

        {/* BLOCK 2: Illness & Encounter */}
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
                {Object.keys(DOCTORS_BY_DEPARTMENT).map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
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
                {department &&
                  DOCTORS_BY_DEPARTMENT[department].map((doc) => (
                    <option key={doc} value={doc}>
                      {doc}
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
              {DIAGNOSIS_OPTIONS.map((diag) => (
                <option key={diag} value={diag}>
                  {diag}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* BLOCK 3: Prescribed Medications (KKM / NPRA) */}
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
                    {KKM_MEDICATIONS.map((m) => (
                      <option key={m.reg_no} value={m.reg_no}>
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
                  {DIAGNOSIS_OPTIONS.map((diag) => (
                    <option key={diag} value={diag}>
                      {diag}
                    </option>
                  ))}
                </select>
              </label>

              {med.product_name !== '' && (
                                <div style={{ ...styles.infoBox, marginTop: '0.6rem' }}>
                  <strong>No. Pendaftaran:</strong> {med.reg_no} | <strong>MDC:</strong> {med.mdc_code} |{' '}
                  <strong>Generik:</strong> {med.generic_name}
                  <br />
                  <strong>Dos:</strong> {med.dose_per_intake}, {med.frequency_per_day}x/sehari (
                  {med.meal_instruction}) | <strong>Jadual:</strong> {med.schedule_times.join(', ')} |{' '}
                  <strong>Jumlah Pil:</strong> {med.total_pills_dispensed}
                </div>
              )}
            </div>
          ))}

                    <button type="button" onClick={addMedication} style={styles.btnSecondary}>
            + Tambah Ubatan
          </button>
        </div>

        {/* BLOCK 4: Appointments & Remarks */}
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
