import 'dotenv/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

// --- Interfaces ---
export interface PatientProfile {
  mrn: string;
  full_name: string;
  synthetic_ic: string;
  preferred_language: string;
  caregiver_name: string;
  caregiver_phone: string;
}

export interface Encounter {
  department: string;
  doctor_name: string;
  diagnosis: string;
  discharge_timestamp: string;
}

export interface Medication {
  reg_no: string;
  product_name: string;
  dose_per_intake: string;
  frequency_per_day: number;
  meal_instruction: string;
  schedule_times: string[];
  duration_days: number;
  total_pills_dispensed: number;
}

export interface Appointments {
  doctor_tca_date: string;
  fasting_required: boolean;
  doctor_remarks: string;
}

export interface PatientDischargeRecord {
  id?: string;
  mrn: string;
  discharge_timestamp: string;
  patient_profile: PatientProfile;
  encounter: Encounter;
  medications: Medication[];
  appointments: Appointments;
  qr_activation_token?: string;
  created_at?: string;
}

// --- Supabase Config ---
const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || '';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseServiceKey || !supabaseAnonKey) {
  throw new Error('Missing SUPABASE environment variables in .env');
}

// ✅ Service role client (bypasses RLS, for backend operations)
export const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false
  }
});

// ✅ Anon key client (subject to RLS, for user auth operations)
export const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false
  }
});

console.log('✅ Supabase clients initialized successfully.');