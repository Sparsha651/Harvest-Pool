import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    CheckCircle2,
    ClipboardList,
    FileText,
    HandCoins,
    IndianRupee,
    ListChecks,
    Megaphone,
    Package,
    ShieldCheck,
    ShoppingCart,
    Tractor,
    Users,
    XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "@/lib/recharts";
import { apiGet, apiPatch, apiPost, errorMessage } from "@/lib/api";
import { useMe } from "@/lib/useMe";
import { useLanguage } from "@/lib/i18n";
import { inr, kg, num, timeAgo } from "@/lib/format";
import { DashboardLayout } from "@/components/DashboardLayout";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AdminContribution, AdminStats, BuyerPayment, NotificationItem, Order, PaymentConfig, PaymentRecord, UserRecord } from "@/types";

const ORDER_STATUSES = ["open", "shortage_window", "completed", "cancelled"] as const;

export default function AdminDashboard() {
    const { t } = useLanguage();
    const { data: user } = useMe();
    const [section, setSection] = useState("overview");
    const queryClient = useQueryClient();

    const { data: stats } = useQuery<AdminStats>({
        queryKey: ["admin-stats"],
        queryFn: () => apiGet<AdminStats>("/admin/stats/full"),
        refetchInterval: 4_000,
    });

    const navItems = [
        { key: "overview", label: t("admin.nav.overview"), icon: <FileText className="h-4 w-4" /> },
        { key: "farmers", label: t("admin.nav.farmers"), icon: <Tractor className="h-4 w-4" /> },
        { key: "buyers", label: t("admin.nav.buyers"), icon: <ShoppingCart className="h-4 w-4" /> },
        { key: "orders", label: t("admin.nav.orders"), icon: <ClipboardList className="h-4 w-4" /> },
        { key: "contributions", label: t("admin.nav.contributions"), icon: <ListChecks className="h-4 w-4" /> },
        { key: "payments", label: t("admin.nav.payments"), icon: <HandCoins className="h-4 w-4" /> },
        { key: "notifications", label: t("admin.nav.notifications"), icon: <Megaphone className="h-4 w-4" /> },
    ];

    const refresh = () => {
        queryClient.invalidateQueries({
            predicate: (q) => typeof q.queryKey[0] === "string" && q.queryKey[0].startsWith("admin-"),
        });
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
    };

    return (
        <DashboardLayout
            title={t("admin.title")}
            navItems={navItems}
            active={section}
            onNavigate={setSection}
            userName={user?.name ?? ""}
            roleLabel={t("nav.admin")}
        >
            {section === "overview" && stats && <Overview stats={stats} />}
            {section === "farmers" && <UsersTable role="farmer" />}
            {section === "buyers" && <UsersTable role="buyer" />}
            {section === "orders" && <OrdersTable refresh={refresh} />}
            {section === "contributions" && <ContributionsTable refresh={refresh} />}
            {section === "payments" && <PaymentsTable refresh={refresh} />}
            {section === "notifications" && <BroadcastPanel refresh={refresh} />}
        </DashboardLayout>
    );
}

function Overview({ stats }: { stats: AdminStats }) {
    const { t } = useLanguage();
    const chartData = [
        { status: t("status.pending"), count: stats.contributions.pending },
        { status: t("status.approved"), count: stats.contributions.approved },
        { status: t("status.accepted"), count: stats.contributions.accepted },
        { status: t("status.rejected"), count: stats.contributions.rejected },
    ];
    return (
        <div className="space-y-6" data-testid="admin-overview">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label={t("admin.kpi.farmers")} value={num(stats.farmers)} icon={<Tractor className="h-4 w-4" />} tone="olive" testid="admin-kpi-farmers" />
                <StatCard label={t("admin.kpi.buyers")} value={num(stats.buyers)} icon={<Users className="h-4 w-4" />} testid="admin-kpi-buyers" />
                <StatCard label={t("admin.kpi.orders")} value={num(stats.orders.total)} icon={<ClipboardList className="h-4 w-4" />} tone="terracotta" testid="admin-kpi-orders-total" />
                <StatCard label={t("admin.kpi.open")} value={num(stats.orders.open)} icon={<Package className="h-4 w-4" />} tone="pumpkin" testid="admin-kpi-orders-open" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label={t("admin.kpi.completed")} value={num(stats.orders.completed)} icon={<CheckCircle2 className="h-4 w-4" />} tone="olive" testid="admin-kpi-orders-completed" />
                <StatCard label={t("admin.kpi.incomplete")} value={num(stats.orders.incomplete)} icon={<ClipboardList className="h-4 w-4" />} testid="admin-kpi-orders-incomplete" />
                <StatCard label={t("admin.kpi.contributions")} value={num(stats.contributions.total)} icon={<ListChecks className="h-4 w-4" />} testid="admin-kpi-contributions-total" />
                <StatCard label={t("admin.kpi.pending")} value={num(stats.contributions.pending)} icon={<ListChecks className="h-4 w-4" />} tone="pumpkin" testid="admin-kpi-contributions-pending" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label={t("admin.kpi.approved")} value={num(stats.contributions.approved)} icon={<CheckCircle2 className="h-4 w-4" />} tone="olive" testid="admin-kpi-contributions-approved" />
                <StatCard label={t("admin.kpi.rejected")} value={num(stats.contributions.rejected)} icon={<XCircle className="h-4 w-4" />} testid="admin-kpi-contributions-rejected" />
                <StatCard label={t("admin.kpi.payments")} value={num(stats.payments.count)} icon={<FileText className="h-4 w-4" />} testid="admin-kpi-payments-count" />
                <StatCard label={t("admin.kpi.paidAmount")} value={inr(stats.payments.total_amount)} icon={<IndianRupee className="h-4 w-4" />} tone="terracotta" testid="admin-kpi-payments-amount" />
            </div>

            <Card className="rounded-2xl border-[#E8E2D9]">
                <CardHeader>
                    <CardTitle className="font-heading text-base font-bold text-[#1C1E17]">{t("admin.nav.contributions")}</CardTitle>
                </CardHeader>
                <CardContent className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#EFE9DF" />
                            <XAxis dataKey="status" tick={{ fontSize: 12, fill: "#5A6052" }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#5A6052" }} />
                            <Tooltip />
                            <Bar dataKey="count" fill="#C94F32" radius={[6, 6, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>
        </div>
    );
}

function UsersTable({ role }: { role: "farmer" | "buyer" }) {
    const { t } = useLanguage();
    const { data: users = [] } = useQuery<UserRecord[]>({
        queryKey: ["admin-users", role],
        queryFn: () => apiGet<UserRecord[]>(`/admin/users?role=${role}`),
        refetchInterval: 5_000,
    });
    return (
        <Card className="rounded-2xl border-[#E8E2D9]">
            <CardContent className="p-0">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t("admin.users.name")}</TableHead>
                            <TableHead>{t("admin.users.email")}</TableHead>
                            <TableHead>{t("admin.users.phone")}</TableHead>
                            <TableHead>{t("admin.users.location")}</TableHead>
                            <TableHead>{t("admin.users.joined")}</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {users.map((u) => (
                            <TableRow key={u.id} data-testid={`admin-user-row-${u.id}`}>
                                <TableCell className="font-medium">{u.name}</TableCell>
                                <TableCell>{u.email}</TableCell>
                                <TableCell>{u.phone}</TableCell>
                                <TableCell>{u.location || "—"}</TableCell>
                                <TableCell>{u.created_at ? u.created_at.slice(0, 10) : "—"}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}

function OrdersTable({ refresh }: { refresh: () => void }) {
    const { t } = useLanguage();
    const { data: orders = [] } = useQuery<Order[]>({
        queryKey: ["admin-orders"],
        queryFn: () => apiGet<Order[]>("/admin/orders"),
        refetchInterval: 4_000,
    });

    const setStatus = useMutation({
        mutationFn: ({ id, status }: { id: string; status: string }) =>
            apiPatch<Order>(`/orders/${id}/status`, { status }),
        onSuccess: () => {
            toast.success("Order status updated");
            refresh();
        },
        onError: (err) => toast.error(errorMessage(err, "Error")),
    });

    return (
        <Card className="rounded-2xl border-[#E8E2D9]" data-testid="admin-orders-table">
            <CardContent className="p-0">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t("admin.contrib.order")}</TableHead>
                            <TableHead>{t("admin.orders.buyer")}</TableHead>
                            <TableHead>{t("admin.orders.qty")}</TableHead>
                            <TableHead>{t("admin.orders.deadline")}</TableHead>
                            <TableHead>{t("admin.orders.status")}</TableHead>
                            <TableHead>{t("admin.orders.changeStatus")}</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {orders.map((o) => (
                            <TableRow key={o.id} data-testid={`admin-order-row-${o.order_code}`}>
                                <TableCell className="font-medium">{o.order_code}<br /><span className="text-xs text-[#5A6052]">{o.crop}</span></TableCell>
                                <TableCell>{o.buyer_name}</TableCell>
                                <TableCell>{kg(o.quantity_required_kg)}<br /><span className="text-xs text-[#5A6052]">✓ {kg(o.accepted_kg)}</span></TableCell>
                                <TableCell>{o.deadline}</TableCell>
                                <TableCell><StatusBadge status={o.status} /></TableCell>
                                <TableCell>
                                    <Select
                                        value={o.status}
                                        onValueChange={(v: string) => setStatus.mutate({ id: o.id, status: v })}
                                        disabled={o.status === "cancelled" || o.status === "completed"}
                                    >
                                        <SelectTrigger size="sm" className="w-40" data-testid={`admin-order-status-select-${o.order_code}`}>
                                            <SelectValue>{(v: string) => t(`status.${v}`)}</SelectValue>
                                        </SelectTrigger>
                                        <SelectContent>
                                            {ORDER_STATUSES.map((s) => <SelectItem key={s} value={s}>{t(`status.${s}`)}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}

function ContributionsTable({ refresh }: { refresh: () => void }) {
    const { t } = useLanguage();
    const [manualTarget, setManualTarget] = useState<AdminContribution | null>(null);
    const { data: contribs = [] } = useQuery<AdminContribution[]>({
        queryKey: ["admin-contributions"],
        queryFn: () => apiGet<AdminContribution[]>("/admin/contributions"),
        refetchInterval: 4_000,
    });
    const { data: payConfig } = useQuery<PaymentConfig>({
        queryKey: ["payment-config"],
        queryFn: () => apiGet<PaymentConfig>("/payments/config"),
        refetchInterval: 30_000,
    });
    const payout = useMutation({
        mutationFn: ({ id, mode, reference }: { id: string; mode: "auto" | "manual"; reference?: string }) =>
            apiPost<{ method: string; amount: number; reference: string }>(`/contributions/${id}/pay`, { mode, reference }),
        onSuccess: (res) => {
            toast.success(`Payout ${inr(res.amount)} sent (${res.method}${res.reference ? " · " + res.reference : ""})`);
            setManualTarget(null);
            refresh();
        },
        onError: (err) => toast.error(errorMessage(err)),
    });

    const act = useMutation({
        mutationFn: ({ id, action }: { id: string; action: string }) =>
            apiPost<AdminContribution>(`/contributions/${id}/${action}`),
        onSuccess: () => {
            toast.success("Updated");
            refresh();
        },
        onError: (err) => toast.error(errorMessage(err, "Error")),
    });

    return (
        <>
            <Card className="rounded-2xl border-[#E8E2D9]" data-testid="admin-contributions-table">
            <CardContent className="p-0">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t("admin.contrib.order")}</TableHead>
                            <TableHead>{t("admin.contrib.farmer")}</TableHead>
                            <TableHead>{t("admin.contrib.qty")}</TableHead>
                            <TableHead>{t("admin.contrib.amount")}</TableHead>
                            <TableHead>{t("payout.title")}</TableHead>
                            <TableHead>{t("farmer.table.status")}</TableHead>
                            <TableHead>{t("admin.contrib.action")}</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {contribs.map((c) => (
                            <TableRow key={c.id} data-testid={`admin-contribution-row-${c.id}`}>
                                <TableCell className="font-medium">{c.order_code}<br /><span className="text-xs text-[#5A6052]">{c.crop}</span></TableCell>
                                <TableCell>{c.farmer_name}<br /><span className="text-xs text-[#5A6052]">{c.farmer_phone}</span></TableCell>
                                <TableCell>{kg(c.quantity_kg)}</TableCell>
                                <TableCell className="font-semibold text-[#C94F32]">{inr(c.quantity_kg * c.price_per_kg)}</TableCell>
                                <TableCell className="text-xs" data-testid={`admin-payout-details-${c.id}`}>
                                    {c.farmer_payout ? (
                                        <>
                                            <p className="font-medium">{c.farmer_payout.account_holder_name}</p>
                                            <p>UPI: {c.farmer_payout.upi_id}</p>
                                            <p>A/C {c.farmer_payout.bank_account_number} · {c.farmer_payout.ifsc}</p>
                                        </>
                                    ) : (
                                        <span className="text-[#C76A10]">No payout details</span>
                                    )}
                                </TableCell>
                                <TableCell>
                                    <StatusBadge status={c.status} /> <StatusBadge status={c.payment_status} />
                                </TableCell>
                                <TableCell>
                                    {c.status === "pending" && (
                                        <div className="flex gap-1.5">
                                            <Button size="xs" className="bg-[#718B4A] text-white hover:bg-[#5C733B]" onClick={() => act.mutate({ id: c.id, action: "approve" })} data-testid={`admin-approve-${c.id}`}>
                                                {t("buyer.actions.approve")}
                                            </Button>
                                            <Button size="xs" variant="outline" className="border-red-200 text-[#D32F2F]" onClick={() => act.mutate({ id: c.id, action: "reject" })} data-testid={`admin-reject-${c.id}`}>
                                                {t("buyer.actions.reject")}
                                            </Button>
                                        </div>
                                    )}
                                    {c.status === "approved" && (
                                        <Button size="xs" className="bg-[#C94F32] text-white hover:bg-[#B04227]" onClick={() => act.mutate({ id: c.id, action: "accept" })} data-testid={`admin-accept-${c.id}`}>
                                            {t("buyer.actions.accept")}
                                        </Button>
                                    )}
                                    {c.status === "accepted" && c.payment_status === "unpaid" && c.buyer_payment_status !== "paid" && (
                                        <span className="text-xs text-[#5A6052]">{t("admin.payout.waiting")}</span>
                                    )}
                                    {c.status === "accepted" && c.payment_status === "unpaid" && c.buyer_payment_status === "paid" && (
                                        <div className="flex flex-col gap-1.5">
                                            <Button size="xs" className="bg-[#F28C28] text-white hover:bg-[#D9771E]" disabled={payout.isPending || !payConfig?.payouts_enabled}
                                                onClick={() => payout.mutate({ id: c.id, mode: "auto" })} data-testid={`admin-pay-auto-${c.id}`}>
                                                {t("admin.payout.auto")}
                                            </Button>
                                            <Button size="xs" variant="outline" disabled={payout.isPending}
                                                onClick={() => setManualTarget(c)} data-testid={`admin-pay-manual-${c.id}`}>
                                                {t("admin.payout.manual")}
                                            </Button>
                                        </div>
                                    )}
                                    {c.payment_status === "paid" && <ShieldCheck className="h-4 w-4 text-[#718B4A]" />}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
        {manualTarget && (
            <ManualPayoutDialog
                contribution={manualTarget}
                isPending={payout.isPending}
                onClose={() => setManualTarget(null)}
                onConfirm={(reference) => payout.mutate({ id: manualTarget.id, mode: "manual", reference })}
            />
        )}
    </>
    );
}

function ManualPayoutDialog({
    contribution,
    isPending,
    onClose,
    onConfirm,
}: {
    contribution: AdminContribution;
    isPending: boolean;
    onClose: () => void;
    onConfirm: (reference: string) => void;
}) {
    const { t } = useLanguage();
    const [reference, setReference] = useState("");
    const amount = contribution.quantity_kg * contribution.price_per_kg;
    const p = contribution.farmer_payout;

    return (
        <Dialog open onOpenChange={(v) => !v && onClose()}>
            <DialogContent className="max-w-md rounded-2xl" data-testid="manual-payout-dialog">
                <DialogHeader>
                    <DialogTitle className="font-heading text-lg font-bold text-[#1C1E17]">
                        {t("admin.payout.manual")} — {contribution.order_code}
                    </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 text-sm">
                    <div className="rounded-xl bg-[#FFF3E8] p-3 text-xs text-[#913821]">
                        <p className="font-bold text-[#1C1E17]">{contribution.farmer_name} · {inr(amount)}</p>
                        {p ? (
                            <div className="mt-1 space-y-0.5">
                                <p>Account holder: {p.account_holder_name}</p>
                                <p>UPI ID: {p.upi_id}</p>
                                <p>Bank A/C: {p.bank_account_number} · IFSC: {p.ifsc}</p>
                            </div>
                        ) : (
                            <p className="mt-1 text-[#C76A10]">No payout details on file</p>
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="manual-payout-ref">UPI / Card / Bank Transaction Reference</Label>
                        <Input
                            id="manual-payout-ref"
                            value={reference}
                            onChange={(e) => setReference(e.target.value)}
                            placeholder="e.g. UPI-412398761234"
                            data-testid="manual-payout-ref-input"
                        />
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={onClose} data-testid="manual-payout-cancel-button">{t("common.cancel")}</Button>
                        <Button
                            className="bg-[#C94F32] text-white hover:bg-[#B04227]"
                            disabled={isPending || !reference.trim()}
                            onClick={() => onConfirm(reference.trim())}
                            data-testid="manual-payout-confirm-button"
                        >
                            {t("admin.contrib.recordPayment")}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function PaymentsTable({ refresh }: { refresh: () => void }) {
    const { t } = useLanguage();
    const [manualTarget, setManualTarget] = useState<AdminContribution | null>(null);
    const { data: payments = [] } = useQuery<PaymentRecord[]>({
        queryKey: ["admin-payments"],
        queryFn: () => apiGet<PaymentRecord[]>("/admin/payments"),
        refetchInterval: 4_000,
    });
    const { data: contribs = [] } = useQuery<AdminContribution[]>({
        queryKey: ["admin-contributions"],
        queryFn: () => apiGet<AdminContribution[]>("/admin/contributions"),
        refetchInterval: 4_000,
    });
    const { data: payConfig } = useQuery<PaymentConfig>({
        queryKey: ["payment-config"],
        queryFn: () => apiGet<PaymentConfig>("/payments/config"),
        refetchInterval: 30_000,
    });
    const payout = useMutation({
        mutationFn: ({ id, mode, reference }: { id: string; mode: "auto" | "manual"; reference?: string }) =>
            apiPost<{ method: string; amount: number; reference: string }>(`/contributions/${id}/pay`, { mode, reference }),
        onSuccess: (res) => {
            toast.success(`Payout ${inr(res.amount)} sent (${res.method}${res.reference ? " · " + res.reference : ""})`);
            setManualTarget(null);
            refresh();
        },
        onError: (err) => toast.error(errorMessage(err)),
    });
    const pendingPayouts = contribs.filter(
        (c) => c.status === "accepted" && c.payment_status === "unpaid" && c.buyer_payment_status === "paid"
    );
    const total = payments.reduce((s, p) => s + p.amount, 0);
    const { data: buyerPayments = [] } = useQuery<BuyerPayment[]>({
        queryKey: ["admin-buyer-payments"],
        queryFn: () => apiGet<BuyerPayment[]>("/admin/buyer-payments"),
        refetchInterval: 4_000,
    });
    return (
        <>
        <div className="space-y-4" data-testid="admin-payments-table">
            <Card className="rounded-2xl border-[#E8E2D9]" data-testid="admin-buyer-payments">
                <CardHeader>
                    <CardTitle className="font-heading text-base font-bold text-[#1C1E17]">{t("admin.buyerPayments")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                    {buyerPayments.length === 0 ? (
                        <p className="text-sm text-[#5A6052]">{t("admin.payments.none")}</p>
                    ) : buyerPayments.map((b) => (
                        <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F2F6ED] px-4 py-2.5 text-sm">
                            <span className="font-medium">{b.order_code} · {b.buyer_name}</span>
                            <span className="text-xs text-[#4D5E37]">{b.razorpay_payment_id}</span>
                            <span className="font-bold text-[#718B4A]">{inr(b.amount)}</span>
                        </div>
                    ))}
                </CardContent>
            </Card>
            {pendingPayouts.length > 0 && (
                <Card className="rounded-2xl border-[#F28C28]/40 bg-[#FFF3E8]/50" data-testid="admin-pending-payouts">
                    <CardHeader>
                        <CardTitle className="font-heading text-base font-bold text-[#913821]">
                            Farmer shares ready to pay ({pendingPayouts.length})
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {pendingPayouts.map((c) => (
                            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E2D9] bg-white px-4 py-3 text-sm">
                                <div>
                                    <p className="font-semibold text-[#1C1E17]">
                                        {c.farmer_name} ({c.order_code} · {c.crop} · {kg(c.quantity_kg)})
                                    </p>
                                    <p className="text-xs text-[#5A6052]">
                                        Phone: {c.farmer_phone || "—"}
                                        {c.farmer_payout
                                            ? ` · UPI: ${c.farmer_payout.upi_id} · A/C ${c.farmer_payout.bank_account_number} (${c.farmer_payout.ifsc})`
                                            : " · No payout details"}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-[#C94F32]">{inr(c.quantity_kg * c.price_per_kg)}</span>
                                    <Button
                                        size="xs"
                                        className="bg-[#F28C28] text-white hover:bg-[#D9771E]"
                                        disabled={payout.isPending || !payConfig?.payouts_enabled}
                                        onClick={() => payout.mutate({ id: c.id, mode: "auto" })}
                                    >
                                        {t("admin.payout.auto")}
                                    </Button>
                                    <Button
                                        size="xs"
                                        variant="outline"
                                        disabled={payout.isPending}
                                        onClick={() => setManualTarget(c)}
                                    >
                                        {t("admin.payout.manual")}
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}
            <p className="text-sm text-[#5A6052]">
                {t("admin.payments.total")}: <strong className="text-[#C94F32]">{inr(total)}</strong>
                {" · "}farmer payouts (RazorpayX or manual UPI/bank transfer).
            </p>
            <Card className="rounded-2xl border-[#E8E2D9]">
                <CardContent className="p-0">
                    {payments.length === 0 ? (
                        <p className="py-14 text-center text-sm text-[#5A6052]">{t("admin.payments.none")}</p>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t("admin.contrib.order")}</TableHead>
                                    <TableHead>{t("admin.contrib.farmer")}</TableHead>
                                    <TableHead>{t("admin.contrib.amount")}</TableHead>
                                    <TableHead>{t("farmer.table.payment")}</TableHead>
                                    <TableHead>{t("admin.users.joined")}</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {payments.map((p) => (
                                    <TableRow key={p.id} data-testid={`admin-payment-row-${p.id}`}>
                                        <TableCell className="font-medium">{p.order_code}</TableCell>
                                        <TableCell>{p.farmer_name}</TableCell>
                                        <TableCell className="font-bold text-[#C94F32]">{inr(p.amount)}</TableCell>
                                        <TableCell>{t("status.paid")} ({p.method}{p.reference ? " · " + p.reference : ""})</TableCell>
                                        <TableCell>{p.created_at ? p.created_at.slice(0, 10) : "—"}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>
        </div>
        {manualTarget && (
            <ManualPayoutDialog
                contribution={manualTarget}
                isPending={payout.isPending}
                onClose={() => setManualTarget(null)}
                onConfirm={(reference) => payout.mutate({ id: manualTarget.id, mode: "manual", reference })}
            />
        )}
    </>
    );
}

function BroadcastPanel({ refresh }: { refresh: () => void }) {
    const { t } = useLanguage();
    const [title, setTitle] = useState("");
    const [message, setMessage] = useState("");
    const [audience, setAudience] = useState("all");

    const broadcast = useMutation({
        mutationFn: () => apiPost("/admin/notifications/broadcast", { title, message, audience }),
        onSuccess: () => {
            toast.success(t("admin.broadcast.sent"));
            setTitle("");
            setMessage("");
            refresh();
        },
    });

    const { data: recent = [] } = useQuery<NotificationItem[]>({
        queryKey: ["admin-notifications"],
        queryFn: () => apiGet<NotificationItem[]>("/admin/notifications"),
        refetchInterval: 4_000,
    });

    return (
        <div className="grid gap-6 xl:grid-cols-2">
            <Card className="rounded-2xl border-[#E8E2D9]" data-testid="admin-broadcast-card">
                <CardHeader>
                    <CardTitle className="font-heading text-base font-bold text-[#1C1E17]">{t("admin.broadcast.title")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="broadcast-title">Title</Label>
                        <Input id="broadcast-title" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="broadcast-title-input" />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="broadcast-message">Message</Label>
                        <Textarea id="broadcast-message" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} data-testid="broadcast-message-input" />
                    </div>
                    <div className="space-y-2">
                        <Label>{t("admin.broadcast.audience")}</Label>
                        <Select value={audience} onValueChange={(v: string) => setAudience(v)}>
                            <SelectTrigger data-testid="broadcast-audience-select">
                                <SelectValue>{(v: string) => (v === "farmers" ? t("admin.broadcast.farmers") : v === "buyers" ? t("admin.broadcast.buyers") : t("admin.broadcast.all"))}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">{t("admin.broadcast.all")}</SelectItem>
                                <SelectItem value="farmers">{t("admin.broadcast.farmers")}</SelectItem>
                                <SelectItem value="buyers">{t("admin.broadcast.buyers")}</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <Button
                        className="bg-[#718B4A] text-white hover:bg-[#5C733B]"
                        onClick={() => broadcast.mutate()}
                        disabled={broadcast.isPending || !title || !message}
                        data-testid="broadcast-send-button"
                    >
                        <Megaphone className="h-4 w-4" /> {t("admin.broadcast.send")}
                    </Button>
                </CardContent>
            </Card>

            <Card className="rounded-2xl border-[#E8E2D9]">
                <CardHeader>
                    <CardTitle className="font-heading text-base font-bold text-[#1C1E17]">{t("admin.recent")}</CardTitle>
                </CardHeader>
                <CardContent className="max-h-96 space-y-2 overflow-y-auto" data-testid="admin-recent-notifications">
                    {recent.slice(0, 15).map((n) => (
                        <div key={n.id} className="rounded-xl bg-[#FAF8F5] px-4 py-3">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-[#1C1E17]">{n.title}</span>
                                <span className="text-[10px] uppercase tracking-wide text-[#9A938A]">{timeAgo(n.created_at)}</span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#5A6052]">{n.message}</p>
                        </div>
                    ))}
                </CardContent>
            </Card>
        </div>
    );
}
