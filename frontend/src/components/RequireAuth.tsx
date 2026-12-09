import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { Loader2, Sprout } from "lucide-react";
import { useMe, dashboardPath } from "@/lib/useMe";
import { useLanguage } from "@/lib/i18n";
import type { Role } from "@/types";

// Route guard: waits for the /auth/me probe, redirects anonymous users to /login and
// role-mismatched users to their own dashboard (server enforces the same rules).
export function RequireAuth({ role, children }: { role?: Role; children: ReactNode }) {
    const { data: user, isLoading } = useMe();
    const { t } = useLanguage();

    if (isLoading) {
        return (
            <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-[#FAF8F5]" data-testid="auth-loading-screen">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C94F32] text-white">
                    <Sprout className="h-7 w-7" />
                </span>
                <span className="flex items-center gap-2 text-sm font-medium text-[#5A6052]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#C94F32]" /> {t("dash.loading")}
                </span>
            </div>
        );
    }

    if (!user) return <Navigate to="/login" replace />;
    if (role && user.role !== role) return <Navigate to={dashboardPath(user.role)} replace />;
    return <>{children}</>;
}
