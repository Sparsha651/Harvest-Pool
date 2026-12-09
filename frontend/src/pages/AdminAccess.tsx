import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";
import { apiPost, ApiError } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Separate founder entry point — admins are never part of public farmer/buyer signup.
export default function AdminAccess() {
    const { t } = useLanguage();
    const [passcode, setPasscode] = useState("");
    const [error, setError] = useState("");

    const login = useMutation({
        mutationFn: () => apiPost("/auth/admin-login", { passcode }),
        onSuccess: () => {
            // Session cookie is set by the backend; hard navigation loads the admin shell clean.
            window.location.assign("/admin");
        },
        onError: (err) => {
            setError(err instanceof ApiError ? t("adminGate.error") : "Network error");
        },
    });

    const onSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        login.mutate();
    };

    return (
        <div className="flex min-h-svh items-center justify-center bg-[#171B12] p-6" data-testid="admin-access-page">
            <div className="w-full max-w-md rounded-3xl border border-[#2B3821] bg-[#1C2415] p-8 shadow-2xl">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#232d1a] text-[#F28C28]">
                    <ShieldCheck className="h-8 w-8" />
                </span>
                <h1 className="mt-6 text-center font-heading text-2xl font-bold tracking-tight text-[#F5F8F2]">
                    {t("adminGate.title")}
                </h1>
                <p className="mt-2 text-center text-sm text-[#9FB093]">{t("adminGate.sub")}</p>

                <form onSubmit={onSubmit} className="mt-8 space-y-4" data-testid="admin-login-form">
                    <div className="space-y-2">
                        <Label htmlFor="admin-passcode" className="text-[#9FB093]">{t("adminGate.passcode")}</Label>
                        <div className="relative">
                            <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9FB093]" />
                            <Input
                                id="admin-passcode"
                                type="password"
                                value={passcode}
                                onChange={(e) => setPasscode(e.target.value)}
                                className="border-[#2B3821] bg-[#232d1a] pl-10 text-[#F5F8F2] placeholder:text-[#5A6052]"
                                placeholder="••••••••••••"
                                data-testid="admin-passcode-input"
                            />
                        </div>
                    </div>

                    {error && (
                        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300" data-testid="admin-login-error-message">
                            {error}
                        </p>
                    )}

                    <Button
                        type="submit"
                        disabled={login.isPending || !passcode}
                        className="w-full bg-[#F28C28] py-2.5 text-white hover:bg-[#D9771E]"
                        data-testid="admin-login-button"
                    >
                        {t("adminGate.enter")}
                    </Button>
                </form>

                <p className="mt-6 rounded-xl border border-[#2B3821] bg-[#232d1a] px-4 py-3 text-[11px] leading-relaxed text-[#9FB093]">
                    {t("adminGate.note")}
                </p>
                <Link to="/" className="mt-4 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#F28C28] hover:underline" data-testid="admin-back-home-link">
                    <ArrowLeft className="h-3.5 w-3.5" /> {t("adminGate.back")}
                </Link>
            </div>
        </div>
    );
}
