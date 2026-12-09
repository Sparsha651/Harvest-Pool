import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { LanguageProvider } from "@/lib/i18n";
import { RequireAuth } from "@/components/RequireAuth";
import Home from "@/pages/Home";
import Login from "@/pages/Login";
import Signup from "@/pages/Signup";
import VerifyOtp from "@/pages/VerifyOtp";
import AdminAccess from "@/pages/AdminAccess";
import FarmerDashboard from "@/pages/FarmerDashboard";
import BuyerDashboard from "@/pages/BuyerDashboard";
import AdminDashboard from "@/pages/AdminDashboard";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
    return (
        <LanguageProvider>
            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/verify-otp" element={<VerifyOtp />} />
                <Route path="/admin-login" element={<AdminAccess />} />
                <Route
                    path="/farmer"
                    element={
                        <RequireAuth role="farmer">
                            <FarmerDashboard />
                        </RequireAuth>
                    }
                />
                <Route
                    path="/buyer"
                    element={
                        <RequireAuth role="buyer">
                            <BuyerDashboard />
                        </RequireAuth>
                    }
                />
                <Route
                    path="/admin"
                    element={
                        <RequireAuth role="admin">
                            <AdminDashboard />
                        </RequireAuth>
                    }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <Toaster richColors position="bottom-right" />
        </LanguageProvider>
    );
}
