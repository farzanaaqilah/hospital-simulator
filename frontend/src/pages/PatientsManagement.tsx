import { useState, useEffect } from 'react';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

export default function PatientsManagement() {
  const [patients, setPatients] = useState<any[]>([]);

  useEffect(() => {
    const fetchPatients = async () => {
      const response = await fetch(`${apiBaseUrl}/api/patients`);
      if (!response.ok) {
        throw new Error('Failed to load discharged patients');
      }
      const rows = await response.json();
      setPatients(rows);
    };

    fetchPatients().catch((err) => console.error(err));
  }, []);

  return (
    <div>
      <h2>Discharged Patients ({patients.length})</h2>
    </div>
  );
}