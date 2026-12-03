/**
 * E-Ubat integration client.
 *
 * Sends the 1-page Discharge Summary PDF to the main E-Ubat backend
 * (AWS EC2, elastic IP) via a RELATIVE URL.
 *
 * Why relative?
 * - In production (Vercel, HTTPS): /api/his/* is rewritten to
 *   http://56.70.68.144:3000/api/his/* by vercel.json — the Vercel
 *   server proxies the request server-side, avoiding browser
 *   Mixed Content (HTTPS -> HTTP) errors.
 * - In local dev: vite.config.ts proxies /api/his to localhost:3000.
 */

export interface EubatUploadResult {
  ok: boolean;
  status: number;
  body: unknown;
}

/**
 * POST the discharge PDF to the E-Ubat backend as multipart/form-data.
 *
 * @param pdfBlob  The generated 1-page PDF blob
 * @param mrn      Patient MRN (sent as an optional form field)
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
      // Symbolic key for the hackathon demo — set VITE_HIS_API_KEY in
      // Vercel project env vars to override.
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
