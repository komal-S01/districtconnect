import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import { Loading } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Files from './pages/Files';
import FileDetail from './pages/FileDetail';
import Actions from './pages/Actions';
import Assets from './pages/Assets';
import AssetDetail from './pages/AssetDetail';
import Feedback from './pages/Feedback';
import Reports from './pages/Reports';
import PublicFeedback from './pages/PublicFeedback';
import Users from './pages/admin/Users';
import Departments from './pages/admin/Departments';
import Activity from './pages/admin/Activity';
import NotFound from './pages/NotFound';

function Protected({ children, roles }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Loading text="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/public/feedback" element={<PublicFeedback />} />
      <Route
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="projects" element={<Projects />} />
        <Route path="projects/:id" element={<ProjectDetail />} />
        <Route path="files" element={<Files />} />
        <Route path="files/:id" element={<FileDetail />} />
        <Route path="actions" element={<Actions />} />
        <Route path="assets" element={<Assets />} />
        <Route path="assets/:id" element={<AssetDetail />} />
        <Route path="feedback" element={<Feedback />} />
        <Route path="reports" element={<Protected roles={['admin', 'officer']}><Reports /></Protected>} />
        <Route path="admin/users" element={<Protected roles={['admin']}><Users /></Protected>} />
        <Route path="admin/departments" element={<Protected roles={['admin']}><Departments /></Protected>} />
        <Route path="admin/activity" element={<Protected roles={['admin']}><Activity /></Protected>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
