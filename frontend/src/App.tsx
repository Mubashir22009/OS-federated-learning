import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import {
  Landing, Auth, PatientDashboard, DoctorDashboard,
  MyReports, AIAnalysis, MyQR, Settings,
  DoctorPatients, ScanQR, ModelDashboard, DoctorSettings, AIChatbot,
  PatientView
} from './pages';
import './index.css';

// Protected Route Component
const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  requiredRole?: 'patient' | 'doctor';
}> = ({ children, requiredRole }) => {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="flex flex-col items-center gap-4">
          <svg
            className="animate-spin h-12 w-12 text-primary"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <p className="text-text-sub dark:text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  if (requiredRole && user?.role !== requiredRole) {
    return <Navigate to={user?.role === 'doctor' ? '/doctor' : '/patient'} replace />;
  }

  return <>{children}</>;
};

function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<Landing />} />
      <Route path="/auth" element={<Auth />} />

      {/* Protected Patient Routes */}
      <Route
        path="/patient"
        element={
          <ProtectedRoute requiredRole="patient">
            <PatientDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/patient/reports"
        element={
          <ProtectedRoute requiredRole="patient">
            <MyReports />
          </ProtectedRoute>
        }
      />
      <Route
        path="/patient/analysis"
        element={
          <ProtectedRoute requiredRole="patient">
            <AIAnalysis />
          </ProtectedRoute>
        }
      />
      <Route
        path="/patient/qr"
        element={
          <ProtectedRoute requiredRole="patient">
            <MyQR />
          </ProtectedRoute>
        }
      />
      <Route
        path="/patient/settings"
        element={
          <ProtectedRoute requiredRole="patient">
            <Settings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/patient/chatbot"
        element={
          <ProtectedRoute requiredRole="patient">
            <AIChatbot />
          </ProtectedRoute>
        }
      />

      {/* Protected Doctor Routes */}
      <Route
        path="/doctor"
        element={
          <ProtectedRoute requiredRole="doctor">
            <DoctorDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/doctor/patients"
        element={
          <ProtectedRoute requiredRole="doctor">
            <DoctorPatients />
          </ProtectedRoute>
        }
      />
      <Route
        path="/doctor/scan"
        element={
          <ProtectedRoute requiredRole="doctor">
            <ScanQR />
          </ProtectedRoute>
        }
      />
      <Route
        path="/doctor/patient-view/:patientId"
        element={
          <ProtectedRoute requiredRole="doctor">
            <PatientView />
          </ProtectedRoute>
        }
      />
      <Route
        path="/doctor/model"
        element={
          <ProtectedRoute requiredRole="doctor">
            <ModelDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/doctor/settings"
        element={
          <ProtectedRoute requiredRole="doctor">
            <DoctorSettings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/doctor/chatbot"
        element={
          <ProtectedRoute requiredRole="doctor">
            <AIChatbot />
          </ProtectedRoute>
        }
      />

      {/* Catch-all redirect */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}

export default App;
