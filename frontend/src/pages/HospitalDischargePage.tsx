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
  Cardiology: ['Dr. Nurul Huda', 'Dr. Lim Wei Ming', 'Dr. Faridah Zainal'],
  'General Medicine (MOPD)': [
    'Dr. Siti Aisyah',
    'Dr. Amirul Hakim',
    'Dr. Tan Mei Fen',
    'Dr. Suresh Nair',
  ],
  Nephrology: ['Dr. Rajesh Kumar', 'Dr. Norazlina Yusof', 'Dr. Kevin Wong'],
};

const DIAGNOSIS_OPTIONS = [
  'Hypertension & Type 2 Diabetes',
  'Ischemic Heart Disease',
  'Chronic Kidney Disease Stage 3',
  'Hyperlipidemia & Hypertension',
  'Type 2 Diabetes & GERD',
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
    'Take blood test 3 days before TCA; watch for dizziness.'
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
      setErrorMsg('Please select a Department and Attending Doctor before discharging.');
      return;
    }

    if (medications.some((m) => !m.product_name)) {
      setErrorMsg('Please select a KKM Medication for every medication entry.');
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
      setSuccessMsg('Discharge record saved successfully!');

      setTimeout(() => {
        navigate('/summary', { state: { dischargeData: savedPayload } });
      }, 1000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to transmit discharge');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem' }}>Hospital Discharge Simulator</h1>
          <p style={{ margin: '0.25rem 0 0', opacity: 0.9, fontSize: '0.9rem' }}>
            Select patient, attending doctor, and KKM medications to trigger a discharge encounter.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/summary')}
          style={styles.headerNavBtn}
        >
          Discharge History &amp; PDF →
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        {/* BLOCK 1: Patient & Caregiver Profile */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Block 1: Patient &amp; Caregiver Profile</h2>

          <label style={styles.label}>
            Search Patient (Name, MRN, or IC):
            <input
              type="text"
              style={styles.input}
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              placeholder="Type name, MRN-2026-..., or IC..."
            />
          </label>

          {/* Match Counter */}
          <div style={{ fontSize: '0.8rem', color: '#475569', margin: '0.4rem 0 0.6rem' }}>
            Showing <strong>{filteredPatients.length}</strong> of <strong>{patients.length}</strong> patients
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
                No matching patients found.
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
            <div><strong>Selected:</strong> {selectedPatient.full_name} ({selectedPatient.mrn})</div>
            <div><strong>Synthetic IC:</strong> {selectedPatient.synthetic_ic}</div>
            <div>
              <strong>Preferred Language:</strong>{' '}
              {selectedPatient.preferred_language === 'ms' ? 'Bahasa Melayu (ms)' : 'English (en)'}
            </div>
            <div>
              <strong>Caregiver:</strong> {selectedPatient.caregiver_name} ({selectedPatient.caregiver_phone})
            </div>
          </div>
        </div>

        {/* BLOCK 2: Illness & Encounter */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Block 2: Illness &amp; Encounter</h2>
          <div style={styles.grid}>
            <label style={styles.label}>
              Department / Section:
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
                  -- Select Department / Section --
                </option>
                {Object.keys(DOCTORS_BY_DEPARTMENT).map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </label>

            <label style={styles.label}>
              Attending Doctor:
              <select
                required
                style={styles.input}
                value={doctorName}
                disabled={!department}
                onChange={(e) => setDoctorName(e.target.value)}
              >
                <option value="" disabled>
                  -- Select Attending Doctor --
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
            Primary Diagnosis:
            <select
              required
              style={styles.input}
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
            >
              <option value="" disabled>
                -- Select Primary Diagnosis --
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
          <h2 style={styles.cardTitle}>Block 3: Prescribed Medications (KKM / NPRA)</h2>
          {medications.map((med, idx) => (
            <div key={idx} style={styles.medRow}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <strong style={{ color: '#0f172a' }}>Medication #{idx + 1}</strong>
                {medications.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeMedication(idx)}
                    style={{ ...styles.btnSecondary, borderColor: '#ef4444', color: '#ef4444', background: '#fef2f2' }}
                  >
                    Remove
                  </button>
                )}
              </div>

              <div style={styles.grid}>
                <label style={styles.label}>
                  KKM Medication:
                  <select
                    required
                    style={styles.input}
                    value={med.reg_no}
                    onChange={(e) => handleMedicationSelect(idx, e.target.value)}
                  >
                    <option value="" disabled>
                      -- Select KKM Medication --
                    </option>
                    {KKM_MEDICATIONS.map((m) => (
                      <option key={m.reg_no} value={m.reg_no}>
                        {m.product_name}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={styles.label}>
                  Duration (Days):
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
                Diagnosis (for this medication):
                <select
                  required
                  style={styles.input}
                  value={med.diagnosis}
                  onChange={(e) => handleMedDiagnosisChange(idx, e.target.value)}
                >
                  <option value="" disabled>
                    -- Select Diagnosis for Medication --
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
                  <strong>Reg No:</strong> {med.reg_no} | <strong>MDC:</strong> {med.mdc_code} |{' '}
                  <strong>Generic:</strong> {med.generic_name}
                  <br />
                  <strong>Dosage:</strong> {med.dose_per_intake}, {med.frequency_per_day}x/day (
                  {med.meal_instruction}) | <strong>Schedule:</strong> {med.schedule_times.join(', ')} |{' '}
                  <strong>Total Pills:</strong> {med.total_pills_dispensed}
                </div>
              )}
            </div>
          ))}

          <button type="button" onClick={addMedication} style={styles.btnSecondary}>
            + Add Medication
          </button>
        </div>

        {/* BLOCK 4: Appointments & Remarks */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Block 4: Appointments &amp; Remarks</h2>
          <div style={styles.grid}>
            <label style={styles.label}>
              Farmasi Refill Date (MyUBAT):
              <input
                type="date"
                required
                style={styles.input}
                value={farmasiRefillDate}
                onChange={(e) => setFarmasiRefillDate(e.target.value)}
              />
            </label>

            <label style={styles.label}>
              Doctor TCA Date:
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
            Fasting Required (Puasa from 10 PM the night before)
          </label>

          <label style={{ ...styles.label, marginTop: '0.85rem' }}>
            Doctor Remarks:
            <textarea
              rows={2}
              style={styles.input}
              value={doctorRemarks}
              onChange={(e) => setDoctorRemarks(e.target.value)}
            />
          </label>
        </div>

        <button type="submit" disabled={isSubmitting} style={styles.btnPrimary}>
          {isSubmitting ? 'Transmitting Discharge...' : 'Discharge Patient & Trigger Encounter'}
        </button>

        {successMsg && (
          <div style={styles.bannerSuccess}>
            <strong>{successMsg}</strong>
          </div>
        )}

        {errorMsg && (
          <div style={styles.bannerError}>
            <strong>Error:</strong> {errorMsg}
          </div>
        )}
      </form>
    </div>
  );
}
