import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const SAMPLE_PAYLOAD = {
  qr_activation_token: 'MG-MRN-2026-0001-DEMO',
  patient_profile: {
    mrn: 'MRN-2026-0001',
    full_name: 'Aminah binti Abdullah',
    synthetic_ic: '620514-10-5122',
    preferred_language: 'ms',
    caregiver_name: 'Farah binti Ahmad',
    caregiver_phone: '+60123456789',
  },
  encounter: {
    department: 'Jabatan Kardiologi',
    doctor_name: 'Dr. Nurul Huda',
    diagnosis: 'Hipertensi & Diabetes Jenis 2',
    discharge_timestamp: new Date().toISOString(),
  },
  medications: [
    {
      reg_no: 'MAL19984012AZ',
      mdc_code: 'C08CA01000T1001XX',
      product_name: 'AMLODIPINE 5MG TABLET',
      generic_name: 'Amlodipine Besilate',
      dose_per_intake: '1 biji',
      frequency_per_day: 1,
      meal_instruction: 'Selepas sarapan',
      schedule_times: ['08:00'],
      duration_days: 30,
      total_pills_dispensed: 30,
    },
  ],
  appointments: {
    farmasi_refill_date: '2026-12-31',
    doctor_tca_date: '2027-01-15',
    fasting_required: true,
    doctor_remarks: 'Ambil ujian darah 3 hari sebelum TCA; pantau pening kepala.',
  },
};

export default function PartnerBridge() {
  const location = useLocation();
  const navigate = useNavigate();

  // Cuba dapatkan data daripada lokasi state, kemudian local storage
  const stateData = location.state?.dischargeData;
  const saved = localStorage.getItem('latest_discharge');
  const initialPayload = stateData || (saved ? JSON.parse(saved) : SAMPLE_PAYLOAD);

  // URL titik akhir rakan kongsi
  const [partnerUrl, setPartnerUrl] = useState<string>('http://localhost:5000/api/webhook/discharge');

  // Teks muatan JSON yang boleh disunting
  const [payloadText, setPayloadText] = useState<string>(
    initialPayload ? JSON.stringify(initialPayload, null, 2) : ''
  );
  const [isSending, setIsSending] = useState(false);
  const [responseLog, setResponseLog] = useState<{ ok: boolean; text: string } | null>(null);

  // Hantar muatan JSON ke titik akhir rakan kongsi
  const handleSend = async () => {
    setIsSending(true);
    setResponseLog(null);

    try {
      const parsed = JSON.parse(payloadText);
      const res = await fetch(partnerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });

      const text = await res.text();
      setResponseLog({
        ok: res.ok,
        text: `HTTP ${res.status} ${res.statusText}\n${text}`,
      });
    } catch (err) {
      setResponseLog({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal menghantar ke sistem rakan kongsi',
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div style={{ maxWidth: 880, margin: '2rem auto', padding: '0 1rem 3rem', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <button
          onClick={() => navigate('/')}
          style={{
            padding: '0.5rem 1rem',
            border: '1px solid #0d9488',
            background: '#f0fdfa',
            color: '#0d9488',
            borderRadius: 6,
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          ← Kembali ke Borang Discaj
        </button>
        <button
          onClick={() => navigate('/summary')}
          style={{
            padding: '0.5rem 1rem',
            border: '1px solid #0d9488',
            background: '#f0fdfa',
            color: '#0d9488',
            borderRadius: 6,
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          Lihat Ringkasan Boleh Cetak
        </button>
      </div>

      <div style={{ background: '#0d9488', color: '#fff', padding: '1.25rem 1.5rem', borderRadius: 10, marginBottom: '1.5rem' }}>
        <h1 style={{ margin: 0, fontSize: '1.4rem' }}>Jambatan Sistem Rakan Kongsi</h1>
        <p style={{ margin: '0.25rem 0 0', opacity: 0.9, fontSize: '0.9rem' }}>
          Hantar muatan JSON discaj 4 blok ke API atau webhook rakan kongsi anda.
        </p>
      </div>

      <div style={{ background: '#fff', border: '1px solid #cbd5e1', borderTop: '4px solid #0d9488', borderRadius: 8, padding: '1.25rem', marginBottom: '1.25rem' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontWeight: 600, fontSize: '0.9rem', marginBottom: '1rem' }}>
          URL Titik Akhir Rakan Kongsi:
          <input
            type="url"
            value={partnerUrl}
            onChange={(e) => setPartnerUrl(e.target.value)}
            style={{ padding: '0.6rem', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: '0.92rem' }}
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontWeight: 600, fontSize: '0.9rem' }}>
          Muatan JSON Discaj 4 Blok:
          <textarea
            rows={16}
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
            style={{
              padding: '0.75rem',
              borderRadius: 6,
              border: '1px solid #cbd5e1',
              fontFamily: 'monospace',
              fontSize: '0.85rem',
            }}
          />
        </label>

        <button
          onClick={handleSend}
          disabled={isSending}
          style={{
            marginTop: '1rem',
            width: '100%',
            padding: '0.9rem',
            background: '#0d9488',
            color: '#fff',
            border: 'none',
            borderRadius: 8,
            fontSize: '1rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {isSending ? 'Menghantar ke Rakan Kongsi...' : 'Hantar Muatan 4 Blok ke Rakan Kongsi'}
        </button>

        {responseLog && (
          <pre
            style={{
              marginTop: '1rem',
              padding: '1rem',
              borderRadius: 8,
              background: responseLog.ok ? '#ecfdf5' : '#fef2f2',
              border: `1px solid ${responseLog.ok ? '#10b981' : '#ef4444'}`,
              color: responseLog.ok ? '#065f46' : '#991b1b',
              whiteSpace: 'pre-wrap',
              fontSize: '0.85rem',
            }}
          >
            {responseLog.text}
          </pre>
        )}
      </div>
    </div>
  );
}
