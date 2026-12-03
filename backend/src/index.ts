import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { supabase } from '../utils/supabaseClient.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Helper: Generate exact Malaysia Time ISO string (+08:00)
function getMalaysiaISOString(dateInput?: string | Date): string {
  const date = dateInput ? new Date(dateInput) : new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}:${get('second')}+08:00`;
}

app.get('/', (_req: Request, res: Response) => {
  res.json({ status: 'E-Ubat Backend is running' });
});

// GET all patients with their permanent prescribed_medications + doctor details
app.get('/api/patients', async (_req: Request, res: Response) => {
  const { data, error } = await supabase
    .from('patients')
    .select('*, prescribed_medications(*, doctors(doctor_name, department))')
    .order('mrn', { ascending: true });

  if (error) return res.status(400).json({ error: error.message });
  return res.json(data);
});

// GET real doctors from Supabase
app.get('/api/doctors', async (_req: Request, res: Response) => {
  const { data, error } = await supabase
    .from('doctors')
    .select('*')
    .order('department', { ascending: true });

  if (error) return res.status(400).json({ error: error.message });
  return res.json(data);
});

// GET real diseases from Supabase
app.get('/api/diseases', async (_req: Request, res: Response) => {
  const { data, error } = await supabase
    .from('diseases')
    .select('*')
    .order('disease_name', { ascending: true });

  if (error) return res.status(400).json({ error: error.message });
  return res.json(data);
});

// GET real KKM medications from Supabase
app.get('/api/medications', async (_req: Request, res: Response) => {
  const { data, error } = await supabase
    .from('medications')
    .select('*')
    .order('product_name', { ascending: true });

  if (error) return res.status(400).json({ error: error.message });
  return res.json(data);
});

app.post('/api/discharge', async (req: Request, res: Response) => {
  try {
    const { patient_profile, encounter, medications, appointments } = req.body;

    if (!patient_profile?.mrn || !patient_profile?.full_name) {
      return res.status(400).json({ error: 'Missing required patient_profile.mrn or full_name' });
    }

    // 1. Upsert patient
    const { data: patient, error: patientErr } = await supabase
      .from('patients')
      .upsert(
        [
          {
            mrn: patient_profile.mrn,
            full_name: patient_profile.full_name,
            synthetic_ic: patient_profile.synthetic_ic,
            preferred_language: patient_profile.preferred_language || 'ms',
            caregiver_name: patient_profile.caregiver_name,
            caregiver_phone: patient_profile.caregiver_phone,
          },
        ],
        { onConflict: 'mrn' }
      )
      .select()
      .single();

    if (patientErr) return res.status(400).json({ error: patientErr.message });

    // 2. Resolve doctor_id UUID from doctors table
    let resolvedDoctorId = encounter?.doctor_id || null;
    if (!resolvedDoctorId && encounter?.doctor_name) {
      const { data: docRow } = await supabase
        .from('doctors')
        .select('id')
        .ilike('doctor_name', encounter.doctor_name.trim())
        .limit(1)
        .maybeSingle();
      resolvedDoctorId = docRow?.id || null;
    }

    // 3. Resolve encounter disease_id UUID from diseases table
    let resolvedEncounterDiseaseId = encounter?.disease_id || null;
    if (!resolvedEncounterDiseaseId && encounter?.diagnosis) {
      const { data: disRow } = await supabase
        .from('diseases')
        .select('id')
        .ilike('disease_name', encounter.diagnosis.trim())
        .limit(1)
        .maybeSingle();
      resolvedEncounterDiseaseId = disRow?.id || null;
    }

    const qrToken = `MG-${patient.mrn}-${Date.now().toString(36).toUpperCase()}`;
    const dischargeTs = encounter?.discharge_timestamp
      ? getMalaysiaISOString(encounter.discharge_timestamp)
      : getMalaysiaISOString();

    let savedMedications: unknown[] = [];
    if (Array.isArray(medications) && medications.length > 0) {
      const medRows = await Promise.all(
        medications.map(async (med: Record<string, unknown>) => {
          // Resolve medication_id UUID via reg_no
          let resolvedMedId = (med.medication_id as string) || null;
          if (!resolvedMedId && med.reg_no) {
            const { data: medRow } = await supabase
              .from('medications')
              .select('id')
              .eq('reg_no', String(med.reg_no).trim())
              .limit(1)
              .maybeSingle();
            resolvedMedId = medRow?.id || null;
          }

          // Resolve medication-specific disease_id UUID
          let resolvedMedDiseaseId = (med.disease_id as string) || resolvedEncounterDiseaseId;
          if (!resolvedMedDiseaseId && med.diagnosis) {
            const { data: medDisRow } = await supabase
              .from('diseases')
              .select('id')
              .ilike('disease_name', String(med.diagnosis).trim())
              .limit(1)
              .maybeSingle();
            resolvedMedDiseaseId = medDisRow?.id || null;
          }

          return {
            mrn: patient.mrn,
            doctor_id: resolvedDoctorId,
            disease_id: resolvedMedDiseaseId,
            medication_id: resolvedMedId,
            reg_no: med.reg_no || '',
            mdc_code: med.mdc_code || '',
            product_name: med.product_name,
            generic_name: med.generic_name || '',
            diagnosis: med.diagnosis || encounter?.diagnosis || '',
            dose_per_intake: med.dose_per_intake || '',
            frequency_per_day: Number(med.frequency_per_day) || 1,
            meal_instruction: med.meal_instruction || '',
            schedule_times: Array.isArray(med.schedule_times) ? med.schedule_times : [],
            duration_days: Number(med.duration_days) || 30,
            total_pills_dispensed: Number(med.total_pills_dispensed) || 30,
            doctor_tca_date: appointments?.doctor_tca_date || null,
            fasting_required: Boolean(appointments?.fasting_required),
            doctor_remarks: appointments?.doctor_remarks || '',
            hospital_source: 'HOSPITAL CYBERJAYA',
            farmasi_refill_date: appointments?.farmasi_refill_date || null,
            discharge_timestamp: dischargeTs,
            qr_activation_token: qrToken,
          };
        })
      );

      const { data: medData, error: medErr } = await supabase
        .from('prescribed_medications')
        .insert(medRows)
        .select();

      if (medErr) return res.status(400).json({ error: medErr.message });
      savedMedications = medData || [];
    }

    return res.status(201).json({
      message: 'Discharge record saved to Supabase',
      qr_activation_token: qrToken,
      discharge_timestamp: dischargeTs,
      patient,
      medications: savedMedications,
    });
  } catch (err) {
    console.error('Discharge insert error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

export default app;
