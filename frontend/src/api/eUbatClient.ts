/**
 * Klien integrasi E-Ubat.
 *
 * Menghantar PDF Ringkasan Discaj 1 halaman ke backend E-Ubat utama
 * (AWS EC2, IP elastik) melalui URL RELATIF.
 *
 * Kenapa relatif?
 * - Dalam production (Vercel, HTTPS): /api/his/* ditulis semula ke
 *   http://56.70.68.144:3000/api/his/* oleh vercel.json — pelayan
 *   Vercel memproksikan permintaan di pihak pelayan, mengelakkan
 *   ralat Mixed Content (HTTPS -> HTTP) pada pelayar.
 * - Dalam dev tempatan: vite.config.ts memproksikan /api/his ke localhost:3000.
 */

export interface EubatUploadResult {
  ok: boolean;
  status: number;
  body: unknown;
}

/**
 * HANTAR PDF discaj ke backend E-Ubat sebagai multipart/form-data.
 *
 * @param pdfBlob  Blob PDF 1 halaman yang dijana
 * @param mrn      MRN pesakit (dihantar sebagai medan borang pilihan)
 */
export async function sendDischargePdfToEUbat(
  pdfBlob: Blob,
  mrn: string
): Promise<EubatUploadResult> {
  const formData = new FormData();
  formData.append('file', pdfBlob, `discharge-${mrn}.pdf`);
  formData.append('mrn', mrn);

  const response = await fetch('/api/his/discharge-pdf', {
    method: 'POST',
    headers: {
      // Kunci simbolik untuk demo hackathon — tetapkan VITE_HIS_API_KEY dalam
      // pembolehubah persekitaran projek Vercel untuk mengatasi.
      'x-api-key': import.meta.env.VITE_HIS_API_KEY || 'change-me-his-secret-key',
    },
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Muatan naik gagal (${response.status}): ${errText}`);
  }

  const body = await response.json().catch(() => ({}));
  return { ok: true, status: response.status, body };
}
