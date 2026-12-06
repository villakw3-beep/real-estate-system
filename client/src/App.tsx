import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Layout } from './components/layout/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Properties from './pages/Properties';
import PropertyForm from './pages/PropertyForm';
import Requests from './pages/Requests';
import RequestForm from './pages/RequestForm';
import Matching from './pages/Matching';
import Appointments from './pages/Appointments';
import Deals from './pages/Deals';
import Renewals from './pages/Renewals';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, isAuthenticated } = useAuth();
  if (loading) return <Navigate to="/login" replace />;
  if (!isAuthenticated()) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AppContent() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <AuthProvider>
              <Layout />
            </AuthProvider>
          }
        >
          <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
          <Route path="/properties" element={<PrivateRoute><Properties /></PrivateRoute>} />
          <Route path="/properties/create" element={<PrivateRoute><PropertyForm /></PrivateRoute>} />
          <Route path="/properties/:id/edit" element={<PrivateRoute><PropertyForm /></PrivateRoute>} />
          <Route path="/requests" element={<PrivateRoute><Requests /></PrivateRoute>} />
          <Route path="/requests/create" element={<PrivateRoute><RequestForm /></PrivateRoute>} />
          <Route path="/requests/:id/edit" element={<PrivateRoute><RequestForm /></PrivateRoute>} />
          <Route path="/matching" element={<PrivateRoute><Matching /></PrivateRoute>} />
          <Route path="/appointments" element={<PrivateRoute><Appointments /></PrivateRoute>} />
          <Route path="/deals" element={<PrivateRoute><Deals /></PrivateRoute>} />
          <Route path="/renewals" element={<PrivateRoute><Renewals /></PrivateRoute>} />
          <Route path="/reports" element={<PrivateRoute><Reports /></PrivateRoute>} />
          <Route path="/settings" element={<PrivateRoute><Settings /></PrivateRoute>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default AppContent;
