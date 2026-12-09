import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPatch, apiPut, errorMessage } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { PayoutDetails, User } from "@/types";

// Shared profile editor for farmer/buyer dashboards.
function PayoutForm() {
    const { t } = useLanguage();
    const queryClient = useQueryClient();
    const { data } = useQuery<PayoutDetails | null>({ queryKey: ["my-payout"], queryFn: () => apiGet<PayoutDetails | null>("/auth/me/payout") });
    const [form, setForm] = useState<PayoutDetails | null>(null);
    const value = form ?? data ?? { account_holder_name: "", upi_id: "", bank_account_number: "", ifsc: "" };
    const set = (key: keyof PayoutDetails) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm({ ...value, [key]: key === "ifsc" ? e.target.value.toUpperCase() : e.target.value });
    const save = useMutation({
        mutationFn: () => apiPut<PayoutDetails>("/auth/me/payout", value),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["my-payout"] });
            queryClient.invalidateQueries({ queryKey: ["me"] });
            toast.success(t("payout.saved"));
        },
        onError: (err) => toast.error(errorMessage(err)),
    });
    return (
        <Card className="max-w-xl rounded-2xl border-[#E8E2D9]" data-testid="payout-panel">
            <CardHeader>
                <CardTitle className="font-heading text-lg font-bold text-[#1C1E17]">{t("payout.title")}</CardTitle>
                <p className="text-xs text-[#5A6052]">{t("payout.hint")}</p>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    {([["account_holder_name", "payout.holder"], ["upi_id", "payout.upi"], ["bank_account_number", "payout.account"], ["ifsc", "payout.ifsc"]] as const).map(([key, label]) => (
                        <div key={key} className="space-y-2">
                            <Label htmlFor={`payout-${key}`}>{t(label)}</Label>
                            <Input id={`payout-${key}`} value={value[key]} onChange={set(key)} data-testid={`payout-${key}-input`} />
                        </div>
                    ))}
                </div>
                <Button onClick={() => save.mutate()} disabled={save.isPending} className="bg-[#C94F32] text-white hover:bg-[#B04227]" data-testid="payout-save-button">
                    <Save className="h-4 w-4" /> {t("payout.save")}
                </Button>
            </CardContent>
        </Card>
    );
}

export function ProfilePanel({ user }: { user: User }) {
    const { t } = useLanguage();
    const queryClient = useQueryClient();
    const [form, setForm] = useState({
        name: user.name,
        phone: user.phone,
        location: user.location,
    });

    const save = useMutation({
        mutationFn: () => apiPatch<User>("/auth/me", form),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["me"] });
            toast.success(t("dash.saved"));
        },
    });

    const field = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value }));

    return (
        <div className="space-y-6">
            <Card className="max-w-xl rounded-2xl border-[#E8E2D9]" data-testid="profile-panel">
                <CardHeader>
                    <CardTitle className="font-heading text-lg font-bold text-[#1C1E17]">{t("dash.profile")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="profile-name">{t("dash.name")}</Label>
                        <Input id="profile-name" value={form.name} onChange={field("name")} data-testid="profile-name-input" />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="profile-phone">{t("dash.phone")}</Label>
                            <Input id="profile-phone" value={form.phone} onChange={field("phone")} data-testid="profile-phone-input" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="profile-location">{t("dash.location")}</Label>
                            <Input id="profile-location" value={form.location} onChange={field("location")} data-testid="profile-location-input" />
                        </div>
                    </div>
                    <div className="grid gap-4 text-sm sm:grid-cols-2">
                        <p><span className="font-medium text-[#5A6052]">{t("dash.email")}:</span> {user.email}</p>
                        <p><span className="font-medium text-[#5A6052]">{t("dash.role")}:</span> {user.role}</p>
                    </div>
                    <Button
                        onClick={() => save.mutate()}
                        disabled={save.isPending}
                        className="bg-[#718B4A] text-white hover:bg-[#5C733B]"
                        data-testid="profile-save-button"
                    >
                        <Save className="h-4 w-4" /> {t("dash.save")}
                    </Button>
                </CardContent>
            </Card>
            {user.role === "farmer" && <PayoutForm />}
        </div>
    );
}
