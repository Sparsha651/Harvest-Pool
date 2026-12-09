import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    CalendarDays,
    CheckCircle2,
    ClipboardList,
    HandCoins,
    ImageOff,
    MapPin,
    PackagePlus,
    Phone,
    Sparkles,
    UserCircle2,
    Wheat,
    XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPatch, apiPost, errorMessage } from "@/lib/api";
import { CreditCard } from "lucide-react";
import { useMe } from "@/lib/useMe";
import { useLanguage } from "@/lib/i18n";
import { inr, kg, num } from "@/lib/format";
import { DashboardLayout } from "@/components/DashboardLayout";
import { StatCard } from "@/components/StatCard";
import { ProfilePanel } from "@/components/ProfilePanel";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import type { CheckoutResponse, Contribution, Order, PaymentConfig } from "@/types";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { cn } from "@/lib/utils";

const QUALITIES = ["Grade A - Premium", "Grade B - Standard", "Grade C - Economy"];

export default function BuyerDashboard() {
    const { t } = useLanguage();
    const { data: user } = useMe();
    const [section, setSection] = useState("orders");

    const { data: orders = [], isLoading } = useQuery<Order[]>({
        queryKey: ["buyer-orders"],
        queryFn: () => apiGet<Order[]>("/orders"),
        refetchInterval: 3_000,
    });

    const totalRequired = orders.reduce((s, o) => s + o.quantity_required_kg, 0);
    const totalApproved = orders.reduce((s, o) => s + o.approved_kg, 0);
    const totalRemaining = orders.reduce((s, o) => s + o.remaining_kg, 0);

    const navItems = [
        { key: "orders", label: t("buyer.nav.orders"), icon: <ClipboardList className="h-4 w-4" /> },
        { key: "create", label: t("buyer.nav.create"), icon: <PackagePlus className="h-4 w-4" /> },
        { key: "profile", label: t("buyer.nav.profile"), icon: <UserCircle2 className="h-4 w-4" /> },
    ];

    return (
        <DashboardLayout
            title={t("buyer.title")}
            navItems={navItems}
            active={section}
            onNavigate={setSection}
            userName={user?.name ?? ""}
            roleLabel={t("auth.role.buyer")}
        >
            {section === "orders" && (
                <div className="space-y-6">
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <StatCard label={t("buyer.kpi.orders")} value={num(orders.length)} icon={<ClipboardList className="h-4 w-4" />} tone="terracotta" testid="kpi-orders-posted" />
                        <StatCard label={t("buyer.kpi.required")} value={kg(totalRequired)} icon={<Wheat className="h-4 w-4" />} testid="kpi-total-required" />
                        <StatCard label={t("buyer.kpi.approved")} value={kg(totalApproved)} icon={<CheckCircle2 className="h-4 w-4" />} tone="olive" testid="kpi-total-approved" />
                        <StatCard label={t("buyer.orders.remaining")} value={kg(totalRemaining)} icon={<HandCoins className="h-4 w-4" />} tone="pumpkin" testid="kpi-total-remaining" />
                    </div>

                    {isLoading ? (
                        <p className="py-16 text-center text-sm text-[#5A6052]">{t("common.loading")}</p>
                    ) : orders.length === 0 ? (
                        <Card className="rounded-2xl border-dashed border-[#E8E2D9]">
                            <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
                                <ClipboardList className="h-10 w-10 text-[#C94F32]/40" />
                                <p className="text-sm text-[#5A6052]">{t("buyer.orders.empty")}</p>
                                <Button size="sm" className="bg-[#C94F32] text-white hover:bg-[#B04227]" onClick={() => setSection("create")} data-testid="buyer-empty-create-order-button">
                                    {t("buyer.create.title")}
                                </Button>
                            </CardContent>
                        </Card>
                    ) : (
                        orders.map((order) => <OrderCard key={order.id} order={order} />)
                    )}
                </div>
            )}

            {section === "create" && <CreateOrderForm onCreated={() => setSection("orders")} />}
            {section === "profile" && user && <ProfilePanel user={user} />}
        </DashboardLayout>
    );
}

function ProgressRow({ label, value, max, color, testid }: { label: string; value: number; max: number; color: string; testid: string }) {
    const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
    return (
        <div>
            <div className="flex justify-between text-[11px] font-medium text-[#5A6052]">
                <span>{label}</span>
                <span data-testid={testid}>{kg(value)}</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[#EFE9DF]">
                <div className={cn("h-full rounded-full transition-all duration-500", color)} style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
}

function OrderCard({ order }: { order: Order }) {
    const { t } = useLanguage();
    const queryClient = useQueryClient();

    const { data: contribs = [] } = useQuery<Contribution[]>({
        queryKey: ["contributions", order.id],
        queryFn: () => apiGet<Contribution[]>(`/contributions?order_id=${order.id}`),
        refetchInterval: 3_000,
    });

    const statusChange = useMutation({
        mutationFn: (status: string) => apiPatch<Order>(`/orders/${order.id}/status`, { status }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["buyer-orders"] });
            queryClient.invalidateQueries({ queryKey: ["farmer-orders"] });
            queryClient.invalidateQueries({ queryKey: ["public-orders"] });
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
            toast.success(t("buyer.orders.closed"));
        },
    });

    const pendingReviews = contribs.filter((c) => c.status === "pending").length;
    const { data: payConfig } = useQuery<PaymentConfig>({
        queryKey: ["payment-config"],
        queryFn: () => apiGet<PaymentConfig>("/payments/config"),
        refetchInterval: 30_000,
    });
    const openReviews = contribs.some((c) => c.status === "pending" || c.status === "approved");
    const fullyAccepted = order.accepted_kg >= order.quantity_required_kg - 1e-6;
    const canPay = order.buyer_payment_status !== "paid" && order.accepted_kg > 0 && !openReviews && (fullyAccepted || order.status === "completed");
    const payAmount = order.accepted_kg * order.price_per_kg;

    const pay = useMutation({
        mutationFn: async () => {
            const checkout = await apiPost<CheckoutResponse>(`/orders/${order.id}/checkout`);
            const result = await openRazorpayCheckout(checkout);
            return apiPost(`/orders/${order.id}/verify-payment`, result);
        },
        onSuccess: () => {
            toast.success(t("pay.success"));
            queryClient.invalidateQueries({ queryKey: ["buyer-orders"] });
            queryClient.invalidateQueries({ queryKey: ["contributions", order.id] });
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
        },
        onError: (err) => toast.error(err instanceof Error && !("status" in err) ? err.message : errorMessage(err)),
    });

    return (
        <Card className="rounded-2xl border-[#E8E2D9] shadow-[0_2px_12px_rgba(28,30,23,0.04)]" data-testid={`buyer-order-card-${order.order_code}`}>
            <CardContent className="space-y-5 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h3 className="font-heading text-lg font-bold text-[#1C1E17]">{order.crop}</h3>
                        <p className="text-xs text-[#5A6052]">{order.order_code} · {inr(order.price_per_kg)}/kg · {order.quality}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <StatusBadge status={order.status} />
                        {order.status === "open" && (
                            <Button variant="outline" size="sm" onClick={() => statusChange.mutate("shortage_window")} disabled={statusChange.isPending} data-testid={`order-close-shortage-${order.order_code}`}>
                                {t("buyer.orders.close")}
                            </Button>
                        )}
                        {order.status === "shortage_window" && (
                            <Button variant="outline" size="sm" onClick={() => statusChange.mutate("completed")} disabled={statusChange.isPending} data-testid={`order-complete-${order.order_code}`}>
                                {t("buyer.orders.complete")}
                            </Button>
                        )}
                    </div>
                </div>

                <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
                    <div className="space-y-1 text-xs text-[#5A6052]">
                        <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-[#F28C28]" /> {order.delivery_location}</p>
                        <p className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> {t("orders.deadline")}: {order.deadline}</p>
                        <p className="flex items-center gap-1.5"><Wheat className="h-3.5 w-3.5 text-[#718B4A]" /> {t("buyer.orders.remaining")}: <strong>{kg(order.remaining_kg)}</strong></p>
                        {order.shortage_window_end && <p className="rounded bg-[#FFF3E8] px-2 py-1 text-[#913821]">→ {order.shortage_window_end}</p>}
                    </div>
                    <div className="space-y-2.5">
                        <ProgressRow label={t("buyer.orders.progress.submitted")} value={order.submitted_kg - order.rejected_kg} max={order.quantity_required_kg} color="bg-[#F28C28]" testid={`progress-submitted-${order.order_code}`} />
                        <ProgressRow label={t("buyer.orders.progress.approved")} value={order.approved_kg} max={order.quantity_required_kg} color="bg-[#718B4A]" testid={`progress-approved-${order.order_code}`} />
                        <ProgressRow label={t("buyer.orders.progress.accepted")} value={order.accepted_kg} max={order.quantity_required_kg} color="bg-[#C94F32]" testid={`progress-accepted-${order.order_code}`} />
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E2D9] bg-[#FFF3E8] px-4 py-3" data-testid={`buyer-payment-panel-${order.order_code}`}>
                    <div className="text-sm">
                        <p className="font-semibold text-[#1C1E17]">{kg(order.accepted_kg)} × {inr(order.price_per_kg)} = <span className="text-[#C94F32]">{inr(payAmount)}</span></p>
                        <p className="text-xs text-[#913821]">
                            {order.buyer_payment_status === "paid"
                                ? `${t("pay.paid")} · ${order.buyer_payment_id ?? ""}`
                                : !canPay
                                    ? t("pay.locked")
                                    : payConfig && !payConfig.enabled
                                        ? t("pay.notConfigured")
                                        : "Card · UPI · Netbanking"}
                        </p>
                    </div>
                    {order.buyer_payment_status === "paid" ? (
                        <StatusBadge status="paid" />
                    ) : (
                        <Button
                            onClick={() => pay.mutate()}
                            disabled={!canPay || pay.isPending || !payConfig?.enabled}
                            className="bg-[#C94F32] text-white hover:bg-[#B04227]"
                            data-testid={`buyer-pay-button-${order.order_code}`}
                        >
                            <CreditCard className="h-4 w-4" /> {t("pay.button")} {inr(payAmount)}
                        </Button>
                    )}
                </div>

                <div className="border-t border-[#EFE9DF] pt-4">
                    <h4 className="flex items-center gap-2 text-sm font-bold text-[#1C1E17]">
                        {t("buyer.orders.contributions")}
                        {pendingReviews > 0 && (
                            <span className="rounded-full bg-[#F28C28] px-2 py-0.5 text-[10px] font-bold text-white" data-testid={`pending-count-${order.order_code}`}>
                                {pendingReviews} {t("buyer.kpi.pending").toLowerCase()}
                            </span>
                        )}
                    </h4>
                    {contribs.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[#5A6052]">{t("buyer.orders.noContributions")}</p>
                    ) : (
                        <div className="mt-3 grid gap-3 xl:grid-cols-2">
                            {contribs.map((c) => (
                                <ContributionCard key={c.id} contribution={c} orderId={order.id} />
                            ))}
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

function ContributionCard({ contribution: c, orderId }: { contribution: Contribution; orderId: string }) {
    const { t } = useLanguage();
    const queryClient = useQueryClient();

    const invalidate = () => {
        queryClient.invalidateQueries({ queryKey: ["contributions", orderId] });
        queryClient.invalidateQueries({ queryKey: ["buyer-orders"] });
        queryClient.invalidateQueries({ queryKey: ["farmer-orders"] });
        queryClient.invalidateQueries({ queryKey: ["my-contributions"] });
        queryClient.invalidateQueries({ queryKey: ["public-orders"] });
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
    };

    const act = useMutation({
        mutationFn: (action: "approve" | "reject" | "accept") => apiPost<Contribution>(`/contributions/${c.id}/${action}`),
        onSuccess: invalidate,
        onError: (err) => {
            toast.error(errorMessage(err, "Error"));
        },
    });

    const ai = c.ai_assessment;

    return (
        <div className="rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] p-4 transition-colors hover:border-[#C94F32]/30" data-testid={`contribution-card-${c.id}`}>
            <div className="flex gap-3">
                {c.image_url ? (
                    <img src={c.image_url} alt={`${c.crop} photo`} className="h-16 w-16 shrink-0 rounded-lg border border-[#E8E2D9] object-cover" data-testid={`contribution-photo-${c.id}`} />
                ) : (
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-[#EFE9DF] text-[#9A938A]">
                        <ImageOff className="h-5 w-5" />
                    </span>
                )}
                <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#1C1E17]" data-testid={`contribution-farmer-${c.id}`}>{c.farmer_name}</p>
                            <p className="flex items-center gap-1 text-xs text-[#5A6052]"><Phone className="h-3 w-3" /> {c.farmer_phone}</p>
                        </div>
                        <StatusBadge status={c.status} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5A6052]">
                        <span className="font-semibold text-[#1C1E17]">{kg(c.quantity_kg)}</span>
                        <span>≈ {inr(c.quantity_kg * c.price_per_kg)}</span>
                        <StatusBadge status={c.payment_status} />
                        {ai?.ok && ai.grade && (
                            <span
                                className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800"
                                title={ai.summary}
                                data-testid={`ai-grade-badge-${c.id}`}
                            >
                                <Sparkles className="h-3 w-3" /> AI Grade {ai.grade} · {ai.quality_score}/100
                            </span>
                        )}
                    </div>
                </div>
            </div>
            {(c.status === "pending" || c.status === "approved") && (
                <div className="mt-3 flex gap-2">
                    {c.status === "pending" ? (
                        <>
                            <Button size="sm" className="flex-1 bg-[#718B4A] text-white hover:bg-[#5C733B]" onClick={() => act.mutate("approve")} disabled={act.isPending} data-testid={`approve-button-${c.id}`}>
                                <CheckCircle2 className="h-4 w-4" /> {t("buyer.actions.approve")}
                            </Button>
                            <Button size="sm" variant="outline" className="flex-1 border-red-200 text-[#D32F2F] hover:bg-red-50" onClick={() => act.mutate("reject")} disabled={act.isPending} data-testid={`reject-button-${c.id}`}>
                                <XCircle className="h-4 w-4" /> {t("buyer.actions.reject")}
                            </Button>
                        </>
                    ) : (
                        <Button size="sm" className="w-full bg-[#C94F32] text-white hover:bg-[#B04227]" onClick={() => act.mutate("accept")} disabled={act.isPending} data-testid={`accept-button-${c.id}`}>
                            <CheckCircle2 className="h-4 w-4" /> {t("buyer.actions.accept")}
                        </Button>
                    )}
                </div>
            )}

        </div>
    );
}

function CreateOrderForm({ onCreated }: { onCreated: () => void }) {
    const { t } = useLanguage();
    const queryClient = useQueryClient();
    const empty = { crop: "", quantity_required_kg: "", price_per_kg: "", quality: QUALITIES[0], delivery_location: "", delivery_address: "", deadline: "", notes: "" };
    const [form, setForm] = useState(empty);
    const [created, setCreated] = useState("");
    const [error, setError] = useState("");

    const set = (key: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value }));

    const create = useMutation({
        mutationFn: () =>
            apiPost<Order>("/orders", {
                ...form,
                quantity_required_kg: Number(form.quantity_required_kg),
                price_per_kg: Number(form.price_per_kg),
            }),
        onSuccess: (order) => {
            // Success ONLY after the server confirms the save (2xx), then reset + live update.
            queryClient.invalidateQueries({ queryKey: ["buyer-orders"] });
            queryClient.invalidateQueries({ queryKey: ["farmer-orders"] });
            queryClient.invalidateQueries({ queryKey: ["public-orders"] });
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
            setForm(empty);
            setCreated(order.order_code);
            toast.success(`${t("buyer.create.success")} — ${order.order_code}`);
            onCreated();
        },
        onError: (err) => {
            setError(errorMessage(err, "Network error — please try again"));
        },
    });

    const onSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setCreated("");
        if (!form.crop || !form.quantity_required_kg || !form.price_per_kg || !form.delivery_location || !form.deadline) {
            setError(t("common.required"));
            return;
        }
        create.mutate();
    };

    return (
        <Card className="mx-auto max-w-3xl rounded-2xl border-[#E8E2D9]" data-testid="create-order-card">
            <CardContent className="p-6 sm:p-8">
                <h2 className="font-heading text-xl font-bold text-[#1C1E17]">{t("buyer.create.title")}</h2>
                <p className="mt-1 text-sm text-[#5A6052]">{t("how.step1.d")}</p>

                <form onSubmit={onSubmit} className="mt-6 space-y-4" data-testid="create-order-form">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="order-crop">{t("buyer.create.crop")}</Label>
                            <Input id="order-crop" value={form.crop} onChange={set("crop")} placeholder="Sona Masoori Rice" data-testid="order-crop-input" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="order-quality">{t("buyer.create.quality")}</Label>
                            <Select value={form.quality} onValueChange={(v: string) => setForm((f) => ({ ...f, quality: v }))}>
                                <SelectTrigger id="order-quality" data-testid="order-quality-select" aria-label={t("buyer.create.quality")}>
                                    <SelectValue>{(v: string) => v}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    {QUALITIES.map((q) => <SelectItem key={q} value={q}>{q}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-2">
                            <Label htmlFor="order-quantity">{t("buyer.create.qty")}</Label>
                            <Input id="order-quantity" type="number" min="1" step="1" value={form.quantity_required_kg} onChange={set("quantity_required_kg")} placeholder="10000" data-testid="order-quantity-input" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="order-price">{t("buyer.create.price")}</Label>
                            <Input id="order-price" type="number" min="0.5" step="0.5" value={form.price_per_kg} onChange={set("price_per_kg")} placeholder="32" data-testid="order-price-input" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="order-deadline">{t("buyer.create.deadline")}</Label>
                            <Input id="order-deadline" type="date" value={form.deadline} onChange={set("deadline")} data-testid="order-deadline-input" />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="order-location">{t("buyer.create.location")}</Label>
                            <Input id="order-location" value={form.delivery_location} onChange={set("delivery_location")} placeholder="Azadpur APMC, Delhi" data-testid="order-location-input" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="order-address">{t("buyer.create.address")}</Label>
                            <Input id="order-address" value={form.delivery_address} onChange={set("delivery_address")} data-testid="order-address-input" />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="order-notes">{t("buyer.create.notes")}</Label>
                        <Textarea id="order-notes" rows={2} value={form.notes} onChange={set("notes")} data-testid="order-notes-input" />
                    </div>

                    {error && (
                        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#D32F2F]" data-testid="create-order-error-message">{error}</p>
                    )}
                    {created && (
                        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800" data-testid="create-order-success-message">
                            ✓ {t("buyer.create.success")}: <strong>{created}</strong>
                        </p>
                    )}

                    <Button type="submit" disabled={create.isPending} className="w-full bg-[#C94F32] py-2.5 text-white hover:bg-[#B04227]" data-testid="order-submit-button">
                        <PackagePlus className="h-4 w-4" /> {create.isPending ? t("buyer.create.submitting") : t("buyer.create.submit")}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}
