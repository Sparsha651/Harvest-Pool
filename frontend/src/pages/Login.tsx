import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Sprout, LogIn, Info } from "lucide-react";
import { toast } from "sonner";
import { apiPost, errorMessage } from "@/lib/api";
import { dashboardPath } from "@/lib/useMe";
import { useLanguage } from "@/lib/i18n";
import { beginSession } from "@/lib/session";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { LoginResponse, Role } from "@/types";

export default function Login() {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [serverError, setServerError] = useState("");

    const login = useMutation({
        mutationFn: () => apiPost<LoginResponse>("/auth/login", { email, password }),
        onSuccess: (res) => {
            if (res.needs_otp || !res.user) {
                navigate("/verify-otp", { state: { email, demoOtp: res.demo_otp } });
                return;
            }
            beginSession();
            toast.success(t("auth.login.title") + " ✓");
            navigate(dashboardPath(res.user.role as Role));
        },
        onError: (err) => {
            setServerError(errorMessage(err, "Network error"));
        },
    });

    const onSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setServerError("");
        if (!email || !password) {
            setServerError(t("common.required"));
            return;
        }
        login.mutate();
    };

    return (
        <div className="flex min-h-svh flex-col bg-[#FAF8F5]">
            <Navbar />
            <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10 sm:px-6">
                <div className="grid w-full overflow-hidden rounded-3xl border border-[#E8E2D9] bg-white shadow-[0_8px_32px_rgba(28,30,23,0.06)] lg:grid-cols-2">
                    {/* Brand panel */}
                    <div className="relative hidden flex-col justify-between bg-[#1C2415] p-10 lg:flex">
                        <div>
                            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#C94F32] text-white">
                                <Sprout className="h-6 w-6" />
                            </span>
                            <h2 className="mt-8 font-heading text-3xl font-extrabold leading-snug text-[#F5F8F2]">
                                {t("hero.title")}
                            </h2>
                            <p className="mt-4 text-sm leading-relaxed text-[#9FB093]">{t("hero.subtitle")}</p>
                        </div>
                        <div className="rounded-2xl border border-[#2B3821] bg-[#232d1a] p-4 text-xs leading-relaxed text-[#9FB093]">
                            <span className="font-semibold text-[#F28C28]">{t("auth.demoCreds")}</span>
                            <br />farmer@demo.in · buyer@demo.in
                        </div>
                    </div>

                    {/* Form */}
                    <div className="p-8 sm:p-10">
                        <h1 className="font-heading text-2xl font-bold tracking-tight text-[#1C1E17]">{t("auth.login.title")}</h1>
                        <p className="mt-1.5 text-sm text-[#5A6052]">{t("auth.login.sub")}</p>

                        <form onSubmit={onSubmit} className="mt-8 space-y-5" data-testid="login-form">
                            <div className="space-y-2">
                                <Label htmlFor="login-email">{t("auth.email")}</Label>
                                <Input
                                    id="login-email"
                                    type="email"
                                    placeholder="you@example.com"
                                    autoComplete="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    data-testid="login-email-input"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="login-password">{t("auth.password")}</Label>
                                <Input
                                    id="login-password"
                                    type="password"
                                    placeholder="••••••••"
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    data-testid="login-password-input"
                                />
                            </div>

                            {serverError && (
                                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#D32F2F]" data-testid="login-error-message">
                                    {serverError}
                                </p>
                            )}

                            <Button
                                type="submit"
                                disabled={login.isPending}
                                className="w-full bg-[#C94F32] py-2.5 text-white hover:bg-[#B04227]"
                                data-testid="login-submit-button"
                            >
                                <LogIn className="h-4 w-4" /> {t("auth.signin")}
                            </Button>
                        </form>

                        <p className="mt-6 text-center text-sm text-[#5A6052]">
                            {t("auth.noAccount")}{" "}
                            <Link to="/signup" className="font-semibold text-[#C94F32] hover:underline" data-testid="login-to-signup-link">
                                {t("nav.signup")}
                            </Link>
                        </p>
                        <p className="mt-4 flex items-start gap-2 rounded-lg bg-[#FFF3E8] px-3 py-2.5 text-[11px] leading-relaxed text-[#913821]">
                            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t("footer.demo")}
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}
