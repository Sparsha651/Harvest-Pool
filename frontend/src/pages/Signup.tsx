import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Sprout, UserPlus, Info } from "lucide-react";
import { apiPost, errorMessage } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import type { SignupResponse } from "@/types";

export default function Signup() {
    const { t, lang } = useLanguage();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const [role, setRole] = useState(params.get("role") === "buyer" ? "buyer" : "farmer");
    const [form, setForm] = useState({ name: "", email: "", phone: "", location: "", password: "", account_holder_name: "", upi_id: "", bank_account_number: "", ifsc: "" });
    const [serverError, setServerError] = useState("");

    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value }));

    const signup = useMutation({
        mutationFn: () => apiPost<SignupResponse>("/auth/signup", { ...form, role, language: lang }),
        onSuccess: (res) => {
            navigate("/verify-otp", {
                state: { email: res.user.email, demoOtp: res.demo_otp, name: res.user.name },
            });
        },
        onError: (err) => {
            setServerError(errorMessage(err, "Network error"));
        },
    });

    const onSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setServerError("");
        const needsPayout = role === "farmer" && (!form.upi_id || !form.bank_account_number || !form.ifsc);
        if (!form.name || !form.email || !form.phone || !form.password || needsPayout) {
            setServerError(t("common.required"));
            return;
        }
        signup.mutate();
    };

    return (
        <div className="flex min-h-svh flex-col bg-[#FAF8F5]">
            <Navbar />
            <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10 sm:px-6">
                <div className="grid w-full overflow-hidden rounded-3xl border border-[#E8E2D9] bg-white shadow-[0_8px_32px_rgba(28,30,23,0.06)] lg:grid-cols-2">
                    {/* Brand panel */}
                    <div className="relative hidden flex-col justify-between bg-[#1C2415] p-10 lg:flex">
                        <div>
                            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#718B4A] text-white">
                                <Sprout className="h-6 w-6" />
                            </span>
                            <h2 className="mt-8 font-heading text-3xl font-extrabold leading-snug text-[#F5F8F2]">
                                {t("auth.signup.title")}
                            </h2>
                            <p className="mt-4 text-sm leading-relaxed text-[#9FB093]">{t("roles.farmer.d")}</p>
                            <ul className="mt-6 space-y-3 text-sm text-[#F5F8F2]">
                                <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#F28C28]" /> {t("roles.buyer.d")}</li>
                                <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#F28C28]" /> {t("how.step2.d")}</li>
                            </ul>
                        </div>
                        <p className="rounded-2xl border border-[#2B3821] bg-[#232d1a] p-4 text-xs leading-relaxed text-[#9FB093]">
                            {t("adminGate.note")}
                        </p>
                    </div>

                    {/* Form */}
                    <div className="p-8 sm:p-10">
                        <h1 className="font-heading text-2xl font-bold tracking-tight text-[#1C1E17]">{t("auth.signup.title")}</h1>
                        <p className="mt-1.5 text-sm text-[#5A6052]">{t("auth.signup.sub")}</p>

                        <form onSubmit={onSubmit} className="mt-8 space-y-4" data-testid="signup-form">
                            <div className="space-y-2">
                                <Label>{t("auth.role")}</Label>
                                <Select value={role} onValueChange={(v: string) => setRole(v)}>
                                    <SelectTrigger data-testid="signup-role-select" aria-label={t("auth.role")}>
                                        <SelectValue>{(v: string) => (v === "buyer" ? t("auth.role.buyer") : t("auth.role.farmer"))}</SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="farmer" data-testid="signup-role-farmer">{t("auth.role.farmer")}</SelectItem>
                                        <SelectItem value="buyer" data-testid="signup-role-buyer">{t("auth.role.buyer")}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="signup-name">{t("auth.name")}</Label>
                                <Input id="signup-name" placeholder="Raju Patil" value={form.name} onChange={set("name")} data-testid="signup-name-input" />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="signup-email">{t("auth.email")}</Label>
                                    <Input id="signup-email" type="email" placeholder="you@example.com" value={form.email} onChange={set("email")} data-testid="signup-email-input" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="signup-phone">{t("auth.phone")}</Label>
                                    <Input id="signup-phone" type="tel" placeholder="98XXXXXXXX" value={form.phone} onChange={set("phone")} data-testid="signup-phone-input" />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="signup-location">{t("auth.location")}</Label>
                                <Input id="signup-location" placeholder="Nashik, Maharashtra" value={form.location} onChange={set("location")} data-testid="signup-location-input" />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="signup-password">{t("auth.password")}</Label>
                                <Input id="signup-password" type="password" placeholder="min. 6 characters" autoComplete="new-password" value={form.password} onChange={set("password")} data-testid="signup-password-input" />
                            </div>

                            {role === "farmer" && (
                                <fieldset className="space-y-3 rounded-xl border border-[#E8E2D9] bg-[#F2F6ED] p-4" data-testid="signup-payout-fields">
                                    <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-[#4D5E37]">{t("payout.title")}</legend>
                                    <p className="text-[11px] text-[#4D5E37]">{t("payout.hint")}</p>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="signup-holder">{t("payout.holder")}</Label>
                                            <Input id="signup-holder" value={form.account_holder_name} onChange={set("account_holder_name")} placeholder="As per bank records" data-testid="signup-holder-input" />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="signup-upi">{t("payout.upi")}</Label>
                                            <Input id="signup-upi" value={form.upi_id} onChange={set("upi_id")} placeholder="name@okaxis" data-testid="signup-upi-input" />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="signup-account">{t("payout.account")}</Label>
                                            <Input id="signup-account" inputMode="numeric" value={form.bank_account_number} onChange={set("bank_account_number")} placeholder="9–18 digits" data-testid="signup-account-input" />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="signup-ifsc">{t("payout.ifsc")}</Label>
                                            <Input id="signup-ifsc" value={form.ifsc} onChange={(e) => setForm((f) => ({ ...f, ifsc: e.target.value.toUpperCase() }))} placeholder="SBIN0001234" maxLength={11} data-testid="signup-ifsc-input" />
                                        </div>
                                    </div>
                                </fieldset>
                            )}

                            {serverError && (
                                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#D32F2F]" data-testid="signup-error-message">
                                    {serverError}
                                </p>
                            )}

                            <Button
                                type="submit"
                                disabled={signup.isPending}
                                className="w-full bg-[#C94F32] py-2.5 text-white hover:bg-[#B04227]"
                                data-testid="signup-submit-button"
                            >
                                <UserPlus className="h-4 w-4" /> {t("auth.signup.cta")}
                            </Button>
                        </form>

                        <p className="mt-6 text-center text-sm text-[#5A6052]">
                            {t("auth.haveAccount")}{" "}
                            <Link to="/login" className="font-semibold text-[#C94F32] hover:underline" data-testid="signup-to-login-link">
                                {t("nav.login")}
                            </Link>
                        </p>
                        <p className="mt-4 flex items-start gap-2 rounded-lg bg-[#FFF3E8] px-3 py-2.5 text-[11px] leading-relaxed text-[#913821]">
                            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t("adminGate.note")}
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}
