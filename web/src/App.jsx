import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import AccessGate from './components/AccessGate';
import HomePage from './pages/HomePage';
import CoursesPage from './pages/CoursesPage';
import CourseDetailPage from './pages/CourseDetailPage';
import FacultyPage from './pages/FacultyPage';
import GuidancePage from './pages/GuidancePage';
import LegalPage from './pages/LegalPage';
import VerifyPage from './pages/VerifyPage';
import DocumentsPage from './pages/DocumentsPage';
import TimetablePage from './pages/TimetablePage';
import ContactPage from './pages/ContactPage';
import PortalsPage from './pages/PortalsPage';
import StudentPortal from './pages/portals/StudentPortal';
import FacultyPortal from './pages/portals/FacultyPortal';
import AdminPortal from './pages/portals/AdminPortal';
import NotFoundPage from './pages/NotFoundPage';
import { useAuth } from './context/AuthProvider';

function PortalEntry() {
  const { user } = useAuth();
  return <Navigate to={user?.role ? `/portal/${user.role}/dashboard` : '/portals'} replace />;
}

export default function App() {
  return (
    <AccessGate>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="courses/:courseId" element={<CourseDetailPage />} />
          <Route path="guidance" element={<GuidancePage />} />
          <Route path="terms" element={<LegalPage slug="terms" />} />
          <Route path="fee-policy" element={<LegalPage slug="fee-policy" />} />
          <Route path="privacy" element={<LegalPage slug="privacy" />} />
          <Route path="faculty" element={<FacultyPage />} />
          <Route path="verify" element={<VerifyPage />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="timetable" element={<TimetablePage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="portals" element={<PortalsPage />} />
          <Route path="portal/login" element={<PortalEntry />} />
          <Route path="portal" element={<Navigate to="/portals" replace />} />
          <Route path="portal/student" element={<StudentPortal />} />
          <Route path="portal/student/dashboard" element={<StudentPortal />} />
          <Route path="portal/faculty" element={<FacultyPortal />} />
          <Route path="portal/faculty/dashboard" element={<FacultyPortal />} />
          <Route path="portal/admin" element={<AdminPortal />} />
          <Route path="portal/admin/dashboard" element={<AdminPortal />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </AccessGate>
  );
}
