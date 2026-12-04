/**
 * Pemetaan terjemahan paparan Inggeris -> Bahasa Melayu.
 *
 * Data dari Supabase disimpan dalam Inggeris (nama jabatan, penyakit,
 * arahan makan). Kita hanya terjemah pada masa PAPARAN — nilai yang
 * dihantar ke backend kekal seperti asal supaya pengumpulan sejarah
 * dan padanan ID tidak pecah.
 */

// Jabatan hospital
const DEPARTMENT_MS: Record<string, string> = {
  Cardiology: 'Jabatan Kardiologi',
  'General Medicine (MOPD)': 'Perubatan Am (MOPD)',
  Nephrology: 'Jabatan Nefrologi',
  Endocrinology: 'Jabatan Endokrinologi',
};

// Nama penyakit (diagnosis)
const DISEASE_MS: Record<string, string> = {
  'Essential Hypertension': 'Hipertensi Esensial',
  'Type 2 Diabetes Mellitus': 'Diabetes Melitus Jenis 2',
  Hyperlipidemia: 'Hiperlipidemia',
  'Chronic Kidney Disease Stage 3': 'Penyakit Buah Pinggang Kronik Tahap 3',
  'Ischemic Heart Disease': 'Penyakit Jantung Iskemia',
};

// Arahan makan ubat
const MEAL_MS: Record<string, string> = {
  'After food': 'Selepas makan',
  'Before food': 'Sebelum makan',
  'After breakfast': 'Selepas sarapan',
  'After dinner': 'Selepas makan malam',
  'With food': 'Bersama makanan',
  'Empty stomach': 'Perut kosong',
};

// Borang ubat (dos)
const FORM_MS: Record<string, string> = {
  TABLET: 'TABLET',
  CAPSULE: 'KAPSUL',
  '1 biji': '1 biji',
};

// Terjemah jabatan (pulangkan nilai asal jika tiada padanan)
export function translateDepartment(dept?: string): string {
  if (!dept) return '';
  return DEPARTMENT_MS[dept] ?? dept;
}

// Terjemah nama penyakit/diagnosis
export function translateDisease(disease?: string): string {
  if (!disease) return '';
  return DISEASE_MS[disease] ?? disease;
}

// Terjemah arahan makan
export function translateMealInstruction(meal?: string): string {
  if (!meal) return '';
  return MEAL_MS[meal] ?? meal;
}

// Terjemah label ubat: TABLET/CAPSULE dll.
export function translateMedForm(text?: string): string {
  if (!text) return '';
  let out = text;
  for (const [en, ms] of Object.entries(FORM_MS)) {
    out = out.replace(new RegExp(en, 'gi'), ms);
  }
  return out;
}
