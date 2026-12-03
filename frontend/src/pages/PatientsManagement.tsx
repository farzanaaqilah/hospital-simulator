import { useState, useEffect } from 'react';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

interface PatientRow {
  mrn: string;
  full_name: string;
  [key: string]: unknown;
}

export default function PatientsManagement() {
  const [patients, setPatients] = useState<PatientRow[]>([]);

  useEffect(() => {
    const fetchPatients = async () => {
      const response = await fetch(`${apiBaseUrl}/api/patients`);
      if (!response.ok) {
        throw new Error('Gagal memuatkan pesakit yang telah discaj');
      }
      const rows = await response.json();
      setPatients(rows);
    };

    fetchPatients().catch((err) => console.error(err));
  }, []);

  return (
    <div>
      <h2>Pesakit Telah Discaj ({patients.length})</h2>
    </div>
  );
}