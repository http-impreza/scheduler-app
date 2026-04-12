import { Navigate, Route, Routes } from "react-router-dom";
import SchedulePage from "./pages/SchedulePage";
import SchedulesPage from "./pages/SchedulesPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/schedules" replace />} />
      <Route path="/schedules" element={<SchedulesPage />} />
      <Route path="/schedule/:id" element={<SchedulePage />} />
    </Routes>
  );
}
