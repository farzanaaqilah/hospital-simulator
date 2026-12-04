import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { generateDischargePdf, type DischargePdfData } from '../utils/dischargePdf';
import { sendDischargePdfToEUbat } from '../api/eUbatClient';
import { translateDisease } from '../utils/translations';

/**
 * Halaman Penghantaran Automatik E-Ubat.
 *
 * Sebaik sahaja rekod discaj disimpan (navigasi dari borang dengan state
 * `dischargeData`), halaman ini akan:
 * 1. Menjana PDF Ringkasan Discaj 1 halaman secara automatik
 * 2. Menghantarkannya ke sistem E-Ubat sebenar (AWS EC2) melalui
 *    proxy Vercel (/api/his/discharge-pdf)
 * 3. Memaparkan status penghantaran, kemudian teruskan ke Ringkasan
 */
export default function PartnerBridge() {
  const location = useLocation();
  const navigate = useNavigate();

  const stateObj = location.state as { dischargeData?: DischargePdfData } | DischargePdfData | null;
  const fromRouter =
    stateObj && 'dischargeData' in stateObj && stateObj.dischargeData
      ? stateObj.dischargeData
      : (stateObj as DischargePdfData | null);

  const saved = localStorage.getItem('latest_discharge');
  let parsedSaved: DischargePdfData | null;
  try {
    parsedSaved = saved ? (JSON.parse(saved) as DischargePdfData) : null;
  } catch {
    parsedSaved = null;
  }

  const dischargeData = fromRouter ?? parsedSaved;

  const [status, setStatus] = useState<'sedang-hantar' | 'berjaya' | 'gagal' | 'tiada-data'>(
    dischargeData ? 'sedang-hantar' : 'tiada-data'
  );
  const [statusMsg, setStatusMsg] = useState<string>(
    'Menjana PDF dan menghantar ke sistem E-Ubat...'
  );
  const hasSent = useRef(false);

  // Penghantaran automatik — hanya sekali setiap muatan
  useEffect(() => {
    if (hasSent.current || !dischargeData) return;
    hasSent.current = true;

    let cancelled = false;

    (async () => {
      try {
        const pdfBlob = generateDischargePdf(dischargeData);
        const result = await sendDischargePdfToEUbat(
          pdfBlob,
          dischargeData.patient_profile.mrn
        );
        if (cancelled) return;
        setStatus('berjaya');
        setStatusMsg(
          `PDF discaj untuk ${dischargeData.patient_profile.mrn} berjaya dihantar ke sistem E-Ubat (HTTP ${result.status}).`
        );

        // Teruskan ke halaman Ringkasan selepas 2.5 saat
        setTimeout(() => {
          if (!cancelled) navigate('/summary', { replace: true });
        }, 2500);
      } catch (err) {
        if (cancelled) return;
        setStatus('gagal');
        setStatusMsg(
          err instanceof Error ? err.message : 'Gagal menghantar PDF ke sistem E-Ubat.'
        );
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dischargeData]);

  const statusStyles: Record<string, { bg: string; border: string; color: string; icon: string }> = {
    'sedang-hantar': { bg: '#eff6ff', border: '#2563eb', color: '#1e3a8a', icon: '⏳' },
    berjaya: { bg: '#ecfdf5', border: '#10b981', color: '#065f46', icon: '✅' },
    gagal: { bg: '#fef2f2', border: '#ef4444', color: '#991b1b', icon: '❌' },
    'tiada-data': { bg: '#f8fafc', border: '#64748b', color: '#475569', icon: 'ℹ️' },
  };
  const s = statusStyles[status];

  return (
    <div style={{ maxWidth: 880, margin: '2rem auto', padding: '0 1rem 3rem', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ background: '#0d9488', color: '#fff', padding: '1.25rem 1.5rem', borderRadius: 10, marginBottom: '1.5rem' }}>
        <h1 style={{ margin: 0, fontSize: '1.4rem' }}>Penghantaran Automatik ke E-Ubat</h1>
        <p style={{ margin: '0.25rem 0 0', opacity: 0.9, fontSize: '0.9rem' }}>
          Ringkasan Discaj PDF dijana dan dihantar terus kepada sistem E-Ubat sebenar.
        </p>
      </div>

      <div
        style={{
          background: s.bg,
          border: `1px solid ${s.border}`,
          borderRadius: 8,
          padding: '1.5rem',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: '2.2rem', marginBottom: '0.5rem' }}>{s.icon}</div>
        <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.15rem', color: s.color }}>
          {status === 'sedang-hantar' && 'Menghantar PDF ke Sistem E-Ubat...'}
          {status === 'berjaya' && 'Berjaya Dihantar!'}
          {status === 'gagal' && 'Penghantaran Gagal'}
          {status === 'tiada-data' && 'Tiada Rekod Discaj'}
        </h2>
        <p style={{ margin: 0, fontSize: '0.92rem', color: s.color, lineHeight: 1.6 }}>
          {statusMsg}
        </p>

        {status === 'sedang-hantar' && (
          <div
            style={{
              marginTop: '1rem',
              height: 6,
              maxWidth: 320,
              margin: '1rem auto 0',
              background: '#bfdbfe',
              borderRadius: 3,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: '40%',
                background: '#2563eb',
                borderRadius: 3,
                animation: 'eubat-slide 1.2s ease-in-out infinite',
              }}
            />
          </div>
        )}
        <style>{`
          @keyframes eubat-slide {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(350%); }
          }
        `}</style>

        {dischargeData && (
          <div
            style={{
              marginTop: '1.25rem',
              padding: '0.85rem 1rem',
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: 6,
              fontSize: '0.85rem',
              color: '#334155',
              textAlign: 'left',
              display: 'inline-block',
            }}
          >
            <div><strong>Pesakit:</strong> {dischargeData.patient_profile.full_name}</div>
            <div><strong>MRN:</strong> {dischargeData.patient_profile.mrn}</div>
            <div><strong>Diagnosis:</strong> {translateDisease(dischargeData.encounter.diagnosis)}</div>
            <div><strong>Ubatan:</strong> {dischargeData.medications.length} item</div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem', justifyContent: 'center' }}>
        <button
          onClick={() => navigate('/', { replace: true })}
          style={{
            padding: '0.6rem 1.2rem',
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
        {(status === 'berjaya' || status === 'gagal') && (
          <button
            onClick={() => navigate('/summary', { replace: true })}
            style={{
              padding: '0.6rem 1.2rem',
              border: 'none',
              background: '#2563eb',
              color: '#ffffff',
              borderRadius: 6,
              cursor: 'pointer',
              fontWeight: 700,
            }}
          >
            Teruskan ke Ringkasan →
          </button>
        )}
      </div>
    </div>
  );
}
