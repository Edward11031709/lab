import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { useLabContext } from "@/hooks/useLabContext";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import Admin from "./pages/Admin";
import LabManage from "./pages/LabManage";
import MyItems from "./pages/MyItems";
import NotFound from "./pages/NotFound";
import StorageUnitPage from "./pages/StorageUnit";
import Instruments from "./pages/Instruments";
import Meetings from "./pages/Meetings";
import Duties from "./pages/Duties";
import AuditLog from "./pages/AuditLog";
import MySchedule from './pages/MySchedule';
import Locate from './pages/Locate';
import Backups from './pages/Backups';

const queryClient = new QueryClient();

type GuardProps = {
  children: React.ReactNode;
  allowUnassigned?: boolean;
  requireAdmin?: boolean;
  requireManager?: boolean;
};

const ProtectedRoute = ({ children, allowUnassigned = false, requireAdmin = false, requireManager = false }: GuardProps) => {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, roles, loading: roleLoading } = useLabContext();
  const location = useLocation();

  if (authLoading || (user && roleLoading)) return <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">Loading...</div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;

  const hasLabAccess = isAdmin || roles.some(r => !!r.lab_id && (r.role === 'lab_manager' || r.role === 'lab_member'));
  const hasManagerAccess = isAdmin || roles.some(r => !!r.lab_id && r.role === 'lab_manager');
  if (requireAdmin && !isAdmin) return <Navigate to="/" replace />;
  if (requireManager && !hasManagerAccess) return <Navigate to="/" replace />;
  if (!allowUnassigned && !hasLabAccess) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const next = new URLSearchParams(location.search).get('next');
  const destination = next && /^\/(?:locate\/|storage\/)/.test(next) && !next.includes('\\') ? next : '/';
  if (loading) return <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">Loading...</div>;
  if (user) return <Navigate to={destination} replace />;
  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Routes>
              <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
              <Route path="/" element={<ProtectedRoute allowUnassigned><Dashboard /></ProtectedRoute>} />
              <Route path="/reset-password" element={<ProtectedRoute allowUnassigned><ResetPassword /></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute requireAdmin><Admin /></ProtectedRoute>} />
              <Route path="/lab-manage" element={<ProtectedRoute requireManager><LabManage /></ProtectedRoute>} />
              <Route path="/my-items" element={<ProtectedRoute><MyItems /></ProtectedRoute>} />
              <Route path="/storage/:unitId" element={<ProtectedRoute><StorageUnitPage /></ProtectedRoute>} />
              <Route path="/instruments" element={<ProtectedRoute><Instruments /></ProtectedRoute>} />
              <Route path="/meetings" element={<ProtectedRoute><Meetings /></ProtectedRoute>} />
              <Route path="/duties" element={<ProtectedRoute><Duties /></ProtectedRoute>} />
              <Route path="/my-schedule" element={<ProtectedRoute><MySchedule /></ProtectedRoute>} />
              <Route path="/locate/:kind/:id" element={<ProtectedRoute><Locate /></ProtectedRoute>} />
              <Route path="/backups" element={<ProtectedRoute><Backups /></ProtectedRoute>} />
              <Route path="/audit" element={<ProtectedRoute><AuditLog /></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
