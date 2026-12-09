import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { apiPost, errorMessage } from "@/lib/api";
import { dashboardPath } from "@/lib/useMe";
import { useLanguage } from "@/lib/i18n";
import { beginSession } from "@/lib/session";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import type { User } from "@/types";

export default function VerifyOtp() {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const state = useLocation().state as { email?: string; demoOtp?: string } | null;
    const email = state?.email ?? "";
    const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
    const [serverError, setServerError] = useState("");
    const inputs = useRef<(HTMLInputElement | null)[]>([]);

    const setDigit = (index: number, value: string) => {
        const clean = value.replace(/\D/g, "");
        if (!clean && value !== "") return;
        const next = [...digits];
        if (clean.length > 1) {
            // Pasted a full code
            clean.slice(0, 6).split("").forEach((d, i) => (next[i] = d));
            setDigits(next);
            inputs.current[Math.min(clean.length, 5)]?.focus();
            return;
        }
        next[index] = clean;
        setDigits(next);
        if (clean && index < 5) inputs.current[index + 1]?.focus();
    };

    const verify = useMutation({
        mutationFn: () => apiPost<User>("/auth/verify-otp", { email, code: digits.join("") }),
        onSuccess: (user) => {
            beginSession();
            toast.success(t("auth.otp.success"));
            navigate(dashboardPath(user.role), { replace: true });
        },
        onError: (err) => {
            setServerError(errorMessage(err, "Network error"));
        },
    });

    const resend = useMutation({
        mutationFn: () => apiPost<{ demo_otp: string | null; message: string }>("/auth/resend-otp", { email }),
        onSuccess: () => setServerError(""),
    });

    const code = resend.data?.demo_otp ?? state?.demoOtp ?? "";

    const onVerify = () => {
        setServerError("");
        verify.mutate();
    };

    if (!email) {
        return (
            <div className="flex min-h-svh flex-col bg-[#FAF8F5]">
                <Navbar />
                <main className="flex flex-1 items-center justify-center p-6">
                    <div className="rounded-2xl border border-[#E8E2D9] bg-white p-8 text-center shadow-sm">
                        <p className="text-sm text-[#5A6052]">{t("auth.otp.back")}</p>
                        <Button className="mt-4 bg-[#C94F32] text-white hover:bg-[#B04227]" onClick={() => navigate("/login")} data-testid="otp-back-login-button">
                            {t("auth.otp.back")}
                        </Button>
                    </div>
                </main>
            </div>
        );
    }

    return (
        <div className="flex min-h-svh flex-col bg-[#FAF8F5]">
            <Navbar />
            <main className="flex flex-1 items-center justify-center px-4 py-12">
                <div className="w-full max-w-md rounded-3xl border border-[#E8E2D9] bg-white p-8 text-center shadow-[0_8px_32px_rgba(28,30,23,0.06)]" data-testid="verify-otp-card">
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#C94F32]">
                        <ShieldCheck className="h-7 w-7" />
                    </span>
                    <h1 className="mt-5 font-heading text-2xl font-bold tracking-tight text-[#1C1E17]">{t("auth.otp.title")}</h1>
                    <p className="mt-2 text-sm text-[#5A6052]">{email} — {t("auth.otp.sub")}</p>

                    {code && (
                        <p className="mt-4 rounded-xl border border-[#F28C28]/40 bg-[#FFF3E8] px-4 py-3 text-sm font-semibold text-[#913821]" data-testid="otp-demo-code-banner">
                            {t("auth.otp.demoNote")} · <span className="font-mono text-lg tracking-[0.3em]">{code}</span>
                        </p>
                    )}

                    <div className="mt-6 flex justify-center gap-2" data-testid="otp-inputs">
                        {digits.map((d, i) => (
                            <input
                                key={i}
                                ref={(el) => {
                                    inputs.current[i] = el;
                                }}
                                value={d}
                                onChange={(e) => setDigit(i, e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Backspace" && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
                                }}
                                inputMode="numeric"
                                maxLength={6}
                                aria-label={`Digit ${i + 1}`}
                                className="h-12 w-11 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-center font-heading text-lg font-bold text-[#1C1E17] outline-none transition-colors focus:border-[#C94F32] focus:ring-2 focus:ring-[#C94F32]/30"
                                data-testid={`otp-digit-${i}`}
                            />
                        ))}
                    </div>

                    {serverError && (
                        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#D32F2F]" data-testid="otp-error-message">
                            {serverError}
                        </p>
                    )}

                    <Button
                        onClick={onVerify}
                        disabled={verify.isPending || digits.join("").length !== 6}
                        className="mt-6 w-full bg-[#C94F32] py-2.5 text-white hover:bg-[#B04227]"
                        data-testid="otp-verify-button"
                    >
                        {t("auth.otp.verify")}
                    </Button>
                    <Button variant="ghost" size="sm" className="mt-3 text-[#718B4A]" onClick={() => resend.mutate()} data-testid="otp-resend-button">
                        {t("auth.otp.resend")}
                    </Button>
                </div>
            </main>
        </div>
    );
}
