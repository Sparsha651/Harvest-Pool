import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    CalendarDays,
    HandCoins,
    ImagePlus,
    ListChecks,
    MapPin,
    Package,
    Sparkles,
    Tractor,
    UserCircle2,
    Wheat,
} from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPost, apiUpload, errorMessage } from "@/lib/api";
import { useMe } from "@/lib/useMe";
import { useLanguage } from "@/lib/i18n";
import { inr, kg, num, daysUntil } from "@/lib/format";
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
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AiAssessment, Contribution, Order } from "@/types";

export default function FarmerDashboard() {
    const { t } = useLanguage();
    const { data: user } = useMe();
    const [section, setSection] = useState("orders");
    const [activeOrder, setActiveOrder] = useState<Order | null>(null);
    const queryClient = useQueryClient();

    const { data: orders = [], isLoading: ordersLoading } = useQuery<Order[]>({
        queryKey: ["farmer-orders"],
        queryFn: () => apiGet<Order[]>("/orders"),
        refetchInterval: 3_000,
    });
    const { data: myContribs = [] } = useQuery<Contribution[]>({
        queryKey: ["my-contributions"],
        queryFn: () => apiGet<Contribution[]>("/contributions/mine"),
        refetchInterval: 3_000,
    });

    const acceptedEarnings = myContribs
        .filter((c) => c.status === "accepted")
        .reduce((sum, c) => sum + c.quantity_kg * c.price_per_kg, 0);
    const pendingCount = myContribs.filter((c) => c.status === "pending").length;

    const navItems = [
        { key: "orders", label: t("farmer.nav.orders"), icon: <Wheat className="h-4 w-4" /> },
        { key: "contributions", label: t("farmer.nav.contributions"), icon: <ListChecks className="h-4 w-4" /> },
        { key: "profile", label: t("farmer.nav.profile"), icon: <UserCircle2 className="h-4 w-4" /> },
    ];

    return (
        <DashboardLayout
            title={t("farmer.title")}
            navItems={navItems}
            active={section}
            onNavigate={setSection}
            userName={user?.name ?? ""}
            roleLabel={t("auth.role.farmer")}
        >
            {section === "orders" && (
                <div className="space-y-6">
                    {user && !user.has_payout_details && (
                        <button onClick={() => setSection("profile")} className="w-full rounded-xl border border-[#F28C28]/40 bg-[#FFF3E8] px-4 py-3 text-left text-sm font-medium text-[#913821] hover:bg-[#FCE5D0]" data-testid="payout-missing-banner">
                            {t("payout.missing")} →
                        </button>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <StatCard label={t("farmer.kpi.open")} value={num(orders.length)} icon={<Wheat className="h-4 w-4" />} tone="terracotta" testid="kpi-open-demands" />
                        <StatCard label={t("farmer.kpi.contributions")} value={num(myContribs.length)} icon={<Package className="h-4 w-4" />} tone="olive" testid="kpi-my-contributions" />
                        <StatCard label={t("farmer.kpi.pending")} value={num(pendingCount)} icon={<ListChecks className="h-4 w-4" />} tone="pumpkin" testid="kpi-pending-review" />
                        <StatCard label={t("farmer.kpi.earnings")} value={inr(acceptedEarnings)} icon={<HandCoins className="h-4 w-4" />} testid="kpi-accepted-earnings" />
                    </div>

                    {ordersLoading ? (
                        <p className="py-16 text-center text-sm text-[#5A6052]">{t("common.loading")}</p>
                    ) : orders.length === 0 ? (
                        <Card className="rounded-2xl border-dashed border-[#E8E2D9]">
                            <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
                                <Wheat className="h-10 w-10 text-[#C94F32]/40" />
                                <p className="text-sm text-[#5A6052]">{t("farmer.empty.orders")}</p>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
                            {orders.map((order) => {
                                const days = daysUntil(order.deadline);
                                return (
                                    <Card key={order.id} className="rounded-2xl border-[#E8E2D9] shadow-[0_2px_12px_rgba(28,30,23,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C94F32]/40" data-testid={`order-card-${order.order_code}`}>
                                        <CardContent className="flex h-full flex-col gap-3 p-5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <h3 className="font-heading text-base font-bold text-[#1C1E17]">{order.crop}</h3>
                                                    <p className="text-xs text-[#5A6052]">{order.order_code} · {order.buyer_name}</p>
                                                </div>
                                                <StatusBadge status={order.status} />
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 text-xs text-[#5A6052]">
                                                <p className="flex items-center gap-1.5"><Wheat className="h-3.5 w-3.5 text-[#718B4A]" /> {kg(order.quantity_required_kg)}</p>
                                                <p className="flex items-center gap-1.5 font-semibold text-[#C94F32]">{inr(order.price_per_kg)}/kg</p>
                                                <p className="col-span-2 flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-[#F28C28]" /> {order.delivery_location}</p>
                                                <p className="col-span-2 flex items-center gap-1.5">
                                                    <CalendarDays className="h-3.5 w-3.5 text-[#5A6052]" /> {t("orders.deadline")}: {order.deadline}
                                                    {days >= 0 && days <= 2 && (
                                                        <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                                            {t("common.closingSoon")}
                                                        </span>
                                                    )}
                                                </p>
                                            </div>
                                            {order.notes && <p className="rounded-lg bg-[#FFF3E8] px-3 py-2 text-xs text-[#913821]">{order.notes}</p>}
                                            <div className="mt-auto flex items-center justify-between border-t border-[#EFE9DF] pt-3">
                                                <div className="text-xs">
                                                    <p className="text-[#5A6052]">{t("farmer.contribute.max")}</p>
                                                    <p className="font-bold text-[#718B4A]" data-testid={`order-remaining-${order.order_code}`}>{kg(order.remaining_kg)}</p>
                                                </div>
                                                <Button
                                                    size="sm"
                                                    className="bg-[#C94F32] text-white hover:bg-[#B04227]"
                                                    disabled={order.remaining_kg <= 0}
                                                    onClick={() => setActiveOrder(order)}
                                                    data-testid={`farmer-contribute-button-${order.order_code}`}
                                                >
                                                    <Tractor className="h-4 w-4" /> {t("farmer.contribute")}
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {section === "contributions" && (
                <Card className="rounded-2xl border-[#E8E2D9]" data-testid="my-contributions-table">
                    <CardContent className="p-0">
                        {myContribs.length === 0 ? (
                            <p className="py-14 text-center text-sm text-[#5A6052]">{t("farmer.empty.contributions")}</p>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>{t("farmer.table.order")}</TableHead>
                                        <TableHead>{t("farmer.table.crop")}</TableHead>
                                        <TableHead>{t("farmer.table.qty")}</TableHead>
                                        <TableHead>{t("farmer.table.status")}</TableHead>
                                        <TableHead>{t("farmer.table.earnings")}</TableHead>
                                        <TableHead>{t("farmer.table.payment")}</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {myContribs.map((c) => (
                                        <TableRow key={c.id} data-testid={`my-contribution-row-${c.id}`}>
                                            <TableCell className="font-medium">{c.order_code}</TableCell>
                                            <TableCell>{c.crop}</TableCell>
                                            <TableCell>{kg(c.quantity_kg)}</TableCell>
                                            <TableCell><StatusBadge status={c.status} /></TableCell>
                                            <TableCell data-testid={`my-contribution-earnings-${c.id}`}>
                                                {c.status === "accepted" ? (
                                                    <span className="font-bold text-[#718B4A]">{inr(c.quantity_kg * c.price_per_kg)}</span>
                                                ) : (
                                                    inr(c.estimated_earnings)
                                                )}
                                            </TableCell>
                                            <TableCell><StatusBadge status={c.payment_status} /></TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>
            )}

            {section === "profile" && user && <ProfilePanel user={user} />}

            {activeOrder && (
                <ContributeDialog
                    order={activeOrder}
                    onClose={() => {
                        setActiveOrder(null);
                        queryClient.invalidateQueries({ queryKey: ["my-contributions"] });
                        queryClient.invalidateQueries({ queryKey: ["farmer-orders"] });
                        queryClient.invalidateQueries({ queryKey: ["buyer-orders"] });
                        queryClient.invalidateQueries({ queryKey: ["public-orders"] });
                        queryClient.invalidateQueries({ queryKey: ["notifications"] });
                    }}
                />
            )}
        </DashboardLayout>
    );
}

function ContributeDialog({ order, onClose }: { order: Order; onClose: () => void }) {
    const { t } = useLanguage();
    const [qty, setQty] = useState("");
    const [notes, setNotes] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState("");
    const [error, setError] = useState("");
    const [uploadedId, setUploadedId] = useState<string | null>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(true);

    // Upload once per picked file; reuse the stored image id for assessment + submission.
    const ensureUploaded = async (): Promise<string | undefined> => {
        if (!file) return undefined;
        if (uploadedId) return uploadedId;
        const fd = new FormData();
        fd.append("file", file);
        const uploaded = await apiUpload<{ id: string; url: string }>("/uploads/crop-image", fd);
        setUploadedId(uploaded.id);
        return uploaded.id;
    };

    const assess = useMutation({
        mutationFn: async () => {
            const imageId = await ensureUploaded();
            return apiPost<AiAssessment>("/ai/assess-image", { image_id: imageId, expected_crop: order.crop });
        },
        onError: (err) => setError(errorMessage(err)),
    });

    const submit = useMutation({
        mutationFn: async () => {
            const imageId = await ensureUploaded();
            // The AI result is attached server-side from the stored assessment — never sent from here.
            return apiPost<Contribution>("/contributions", {
                order_id: order.id,
                quantity_kg: Number(qty),
                quality_notes: notes,
                image_id: imageId,
            });
        },
        onSuccess: () => {
            toast.success(t("farmer.contribute.success"));
            close();
        },
        onError: (err) => {
            setError(errorMessage(err, "Network error"));
        },
    });

    const close = () => {
        setOpen(false);
        setTimeout(onClose, 150);
    };

    const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0] ?? null;
        if (f && f.size > 5 * 1024 * 1024) {
            setError("Image is larger than 5 MB");
            return;
        }
        setError("");
        setFile(f);
        setUploadedId(null);
        assess.reset();
        if (preview) URL.revokeObjectURL(preview);
        setPreview(f ? URL.createObjectURL(f) : "");
    };

    const maxQty = order.remaining_kg;
    const rank: Record<string, number> = { A: 3, B: 2, C: 1 };
    const qParts = order.quality.toUpperCase().split(" ");
    const needGrade = qParts[0] === "GRADE" && rank[qParts[1]?.[0] ?? ""] ? qParts[1][0] : "C";
    const ai = assess.data;
    const aiProblem = !ai
        ? t("ai.required")
        : !ai.ok
            ? ai.message || t("farmer.contribute.aiUnavailable")
            : !ai.matches_expected
                ? `AI check: the photo does not show ${order.crop}.`
                : (rank[ai.grade ?? "C"] ?? 0) < rank[needGrade]
                    ? `AI check: visible quality is Grade ${ai.grade}, this order needs Grade ${needGrade} or better.`
                    : "";

    return (
        <Dialog open={open} onOpenChange={(v) => !v && close()}>
            <DialogContent className="max-h-[90svh] max-w-lg overflow-y-auto rounded-2xl" data-testid="contribute-dialog">
                <DialogHeader>
                    <DialogTitle className="font-heading text-lg font-bold text-[#1C1E17]">
                        {t("farmer.contribute.title")} — {order.crop}
                    </DialogTitle>
                </DialogHeader>

                <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FFF3E8] p-3 text-center text-xs text-[#913821]">
                        <div><p className="font-bold">{kg(order.quantity_required_kg)}</p><p>{t("buyer.orders.requiredQty")}</p></div>
                        <div><p className="font-bold">{kg(maxQty)}</p><p>{t("farmer.contribute.max")}</p></div>
                        <div><p className="font-bold">{inr(order.price_per_kg)}</p><p>/ kg</p></div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="contribution-quantity">{t("farmer.contribute.qty")}</Label>
                        <Input
                            id="contribution-quantity"
                            type="number"
                            min="0"
                            step="0.5"
                            value={qty}
                            onChange={(e) => setQty(e.target.value)}
                            placeholder={`max ${maxQty}`}
                            data-testid="contribution-quantity-input"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="contribution-notes">{t("farmer.contribute.notes")}</Label>
                        <Textarea
                            id="contribution-notes"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            rows={2}
                            placeholder="Harvest date, storage, transport…"
                            data-testid="contribution-notes-input"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>{t("farmer.contribute.photo").replace(/\s*\(.*\)/, "")}</Label>
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => fileInput.current?.click()}
                                className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#E8E2D9] bg-[#FAF8F5] text-[#5A6052] transition-colors hover:border-[#C94F32]/50"
                                data-testid="contribution-photo-button"
                            >
                                {preview ? (
                                    <img src={preview} alt="crop preview" className="h-full w-full object-cover" />
                                ) : (
                                    <ImagePlus className="h-6 w-6" />
                                )}
                            </button>
                            <div className="text-xs text-[#5A6052]">
                                <p>{t("farmer.contribute.photoHint")}</p>
                                <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pickFile} data-testid="contribution-photo-input" />
                                {file && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="mt-2 border-[#718B4A] text-[#718B4A] hover:bg-[#F2F6ED]"
                                        onClick={() => assess.mutate()}
                                        disabled={assess.isPending}
                                        data-testid="ai-assess-button"
                                    >
                                        <Sparkles className="h-4 w-4" />
                                        {assess.isPending ? t("farmer.contribute.aiRunning") : t("farmer.contribute.ai")}
                                    </Button>
                                )}
                            </div>
                        </div>

                        {assess.data && (
                            <div className="rounded-xl border border-[#E8E2D9] bg-[#F2F6ED] p-3 text-xs" data-testid="ai-assessment-result">
                                {assess.data.ok ? (
                                    <>
                                        <div className="flex items-center justify-between">
                                            <span className="font-heading text-sm font-bold text-[#213012]">{t("farmer.contribute.aiResult")}</span>
                                            {assess.data.grade && (
                                                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${assess.data.grade === "A"
                                                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                                        : assess.data.grade === "B"
                                                            ? "border-amber-200 bg-amber-50 text-amber-800"
                                                            : "border-orange-200 bg-orange-50 text-orange-800"
                                                    }`}>
                                                    Grade {assess.data.grade}
                                                </span>
                                            )}
                                        </div>
                                        {assess.data.crop_identified && (
                                            <p className="mt-1.5 text-[#4D5E37]">
                                                {assess.data.crop_identified} ·{" "}
                                                {assess.data.matches_expected ? "✓ matches" : "✗ does not match"} “{order.crop}”
                                                {assess.data.quality_score != null && ` · score ${assess.data.quality_score}/100`}
                                            </p>
                                        )}
                                        {assess.data.visible_issues.length > 0 && (
                                            <ul className="mt-1.5 list-inside list-disc text-[#C76A10]">
                                                {assess.data.visible_issues.map((i, k) => <li key={k}>{i}</li>)}
                                            </ul>
                                        )}
                                        <p className="mt-2 text-[10px] leading-relaxed text-[#4D5E37]/80">{assess.data.disclaimer}</p>
                                    </>
                                ) : (
                                    <>
                                        <p className="font-semibold text-[#C76A10]" data-testid="ai-unavailable-message">{t("farmer.contribute.aiUnavailable")}</p>
                                        <p className="mt-1 text-[#4D5E37]">{assess.data.message}</p>
                                    </>
                                )}
                            </div>
                        )}
                    </div>

                    <p
                        className={aiProblem ? "rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800" : "rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"}
                        data-testid="ai-gate-status"
                    >
                        {aiProblem || t("ai.passed")}
                    </p>

                    {error && (
                        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#D32F2F]" data-testid="contribution-error-message">
                            {error}
                        </p>
                    )}

                    <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={close} data-testid="contribution-cancel-button">{t("common.cancel")}</Button>
                        <Button
                            onClick={() => submit.mutate()}
                            disabled={submit.isPending || !!aiProblem || !qty || Number(qty) <= 0 || Number(qty) > maxQty + 1e-9}
                            className="bg-[#C94F32] text-white hover:bg-[#B04227]"
                            data-testid="contribution-submit-button"
                        >
                            {t("farmer.contribute.submit")}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
