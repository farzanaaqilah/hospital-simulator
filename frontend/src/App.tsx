import { BrowserRouter, Routes, Route } from 'react-router-dom';
import HospitalDischargePage from './pages/HospitalDischargePage';
import EncounterSummaryPage from './EncounterSummaryPage';
import PartnerBridge from './pages/PartnerBridge';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HospitalDischargePage />} />
        <Route path="/summary" element={<EncounterSummaryPage />} />
        <Route path="/partner" element={<PartnerBridge />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;