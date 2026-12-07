import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClientInstance } from "@/lib/query-client";
import { BrowserRouter as Router, Route, Routes, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/AuthContext";
import ScrollToTop from "./components/ScrollToTop";
import ProtectedRoute, { FullScreenSpinner } from "@/components/ProtectedRoute";
import Layout from "@/components/Layout";
import { IS_DEMO } from "@/api/client";

// כל דף נטען רק כשנכנסים אליו — כך הטעינה הראשונה קטנה ומהירה
const Login = lazy(() => import("@/pages/Login"));
const Register = lazy(() => import("@/pages/Register"));
const ForgotPassword = lazy(() => import("@/pages/ForgotPassword"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));
const Home = lazy(() => import("@/pages/Home"));
const CalendarPage = lazy(() => import("@/pages/CalendarPage"));
const Tasks = lazy(() => import("@/pages/Tasks"));
const Todos = lazy(() => import("@/pages/Todos"));
const Results = lazy(() => import("@/pages/Results"));
const Settings = lazy(() => import("@/pages/Settings"));
const Invites = lazy(() => import("@/pages/Invites"));
const PageNotFound = lazy(() => import("@/lib/PageNotFound"));

// מי שכבר מחובר/ת ונכנס/ת לדף כניסה — עובר/ת ישר לאפליקציה
function GuestOnly({ children }) {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  if (isLoadingAuth) return <FullScreenSpinner />;
  return isAuthenticated ? <Navigate to="/" replace /> : children;
}

function AppRoutes() {
  return (
    <Suspense fallback={<FullScreenSpinner />}>
      <Routes>
        <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
        <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/todos" element={<Todos />} />
            <Route path="/results" element={<Results />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/invites" element={<Invites />} />
          </Route>
        </Route>
        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClientInstance}>
      <AuthProvider>
        <Router>
          <ScrollToTop />
          <AppRoutes />
        </Router>
        <Toaster />
        {IS_DEMO && (
          <div dir="rtl" className="fixed bottom-3 left-3 z-[10000] rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-xs font-medium px-3 py-1.5 shadow-sm pointer-events-none">
            🧪 מצב הדגמה — הנתונים נשמרים רק בדפדפן הזה
          </div>
        )}
      </AuthProvider>
    </QueryClientProvider>
  );
}
