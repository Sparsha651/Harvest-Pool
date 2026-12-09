import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
    ArrowRight,
    CalendarDays,
    ClipboardList,
    HandCoins,
    MapPin,
    ShieldCheck,
    Sprout,
    Tractor,
    Wheat,
} from "lucide-react";
import { apiGet } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { inr, kg, num } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { StatusBadge } from "@/components/StatusBadge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { PublicOrder } from "@/types";

const HERO_IMG =
    "https://images.unsplash.com/photo-1530507629858-e4977d30e9e0?crop=entropy&cs=srgb&fm=jpg&q=85";

function usePublicOrders() {
    return useQuery<PublicOrder[]>({
        queryKey: ["public-orders"],
        queryFn: () => apiGet<PublicOrder[]>("/orders/public"),
        retry: false,
        refetchInterval: 5_000,
        // The page renders the same shell with an empty-state when the API is unreachable.
        select: (rows) => rows ?? [],
    });
}

export default function Home() {
    const { t } = useLanguage();
    const { data: orders, isError } = usePublicOrders();
    const openOrders = (orders ?? []).slice(0, 3);
    const pooledKg = (orders ?? []).reduce(
        (sum, o) => sum + (o.status === "open" ? o.quantity_required_kg - o.approved_kg : 0),
        0,
    );

    const steps = [
        { icon: <ClipboardList className="h-6 w-6" />, title: t("how.step1.t"), desc: t("how.step1.d") },
        { icon: <Tractor className="h-6 w-6" />, title: t("how.step2.t"), desc: t("how.step2.d") },
        { icon: <HandCoins className="h-6 w-6" />, title: t("how.step3.t"), desc: t("how.step3.d") },
    ];

    return (
        <div className="flex min-h-svh flex-col bg-[#FAF8F5]">
            <Navbar />

            {/* Hero */}
            <section className="relative overflow-hidden">
                <img src={HERO_IMG} alt="" className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(28,23,19,0.85)_0%,rgba(45,35,28,0.66)_100%)]" />
                <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-6 py-20 sm:py-24 lg:grid-cols-[1.15fr_0.85fr] lg:px-12 lg:py-28">
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
                        <span className="inline-flex items-center gap-2 rounded-full border border-[#F28C28]/50 bg-[#F28C28]/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#FFB26B]">
                            <Sprout className="h-3.5 w-3.5" /> {t("hero.badge")}
                        </span>
                        <h1 className="mt-6 font-heading text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl lg:text-[3.5rem]">
                            {t("hero.title")}
                        </h1>
                        <p className="mt-5 max-w-xl text-base leading-relaxed text-[#E5DEC9] sm:text-lg">
                            {t("hero.subtitle")}
                        </p>
                        <div className="mt-8 flex flex-wrap gap-3">
                            <Link
                                to="/signup?role=farmer"
                                className={buttonVariants({ size: "lg", className: "bg-[#C94F32] text-white hover:bg-[#B04227]" })}
                                data-testid="hero-cta-farmer"
                            >
                                {t("hero.cta.farmer")} <ArrowRight className="h-4 w-4" />
                            </Link>
                            <Link
                                to="/signup?role=buyer"
                                className={buttonVariants({ size: "lg", className: "border-[#F28C28] bg-[#F28C28] text-white hover:bg-[#D9771E]" })}
                                data-testid="hero-cta-buyer"
                            >
                                {t("hero.cta.buyer")}
                            </Link>
                        </div>
                    </motion.div>

                    {/* Live pooled demands card */}
                    <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: 0.1 }}
                        className="rounded-2xl border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur-md"
                        data-testid="hero-live-orders-card"
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="font-heading text-base font-bold text-white">{t("hero.card.title")}</h2>
                            <span className="flex items-center gap-1.5 text-xs font-medium text-[#FFB26B]">
                                <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#F28C28] opacity-75" />
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#F28C28]" />
                                </span>
                                {isError ? "—" : `${num(pooledKg)} kg ${t("orders.pooled")}`}
                            </span>
                        </div>
                        <div className="mt-4 space-y-3">
                            {openOrders.map((o) => (
                                <div key={o.order_code} className="rounded-xl bg-white/95 p-4" data-testid={`hero-order-${o.order_code}`}>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-heading text-sm font-bold text-[#1C1E17]">{o.crop}</span>
                                        <span className="rounded-full bg-[#FFF3E8] px-2.5 py-0.5 text-xs font-semibold text-[#913821]">
                                            {inr(o.price_per_kg)}/kg
                                        </span>
                                    </div>
                                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5A6052]">
                                        <span className="flex items-center gap-1"><Wheat className="h-3.5 w-3.5 text-[#718B4A]" /> {kg(o.quantity_required_kg)} {t("orders.required").toLowerCase()}</span>
                                        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#C94F32]" /> {o.delivery_location}</span>
                                        <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5 text-[#F28C28]" /> {o.deadline}</span>
                                    </div>
                                </div>
                            ))}
                            {openOrders.length === 0 && (
                                <p className="rounded-xl bg-white/95 p-6 text-center text-sm text-[#5A6052]">
                                    {t("hero.card.empty")}
                                </p>
                            )}
                        </div>
                        <Link to="/signup" className="mt-4 block text-center text-xs font-semibold text-[#FFB26B] hover:underline">
                            {t("hero.card.join")} →
                        </Link>
                    </motion.div>
                </div>
            </section>

            {/* How it works */}
            <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-12">
                <div className="mx-auto max-w-2xl text-center">
                    <h2 className="font-heading text-3xl font-bold tracking-tight text-[#1C1E17]">{t("how.title")}</h2>
                    <p className="mt-3 text-[#5A6052]">{t("how.sub")}</p>
                </div>
                <div className="mt-10 grid gap-6 md:grid-cols-3">
                    {steps.map((s, i) => (
                        <Card
                            key={i}
                            className="group rounded-2xl border-[#E8E2D9] shadow-[0_2px_12px_rgba(28,30,23,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-[#C94F32]/40 hover:shadow-[0_8px_24px_rgba(201,79,50,0.08)]"
                        >
                            <CardContent className="p-6">
                                <div className="flex items-center justify-between">
                                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#C94F32] transition-colors group-hover:bg-[#C94F32] group-hover:text-white">
                                        {s.icon}
                                    </span>
                                    <span className="font-heading text-3xl font-extrabold text-[#EFE9DF]">0{i + 1}</span>
                                </div>
                                <h3 className="mt-4 font-heading text-lg font-bold text-[#1C1E17]">{s.title}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-[#5A6052]">{s.desc}</p>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </section>

            {/* Role cards */}
            <section className="bg-[#FFF3E8] py-16">
                <div className="mx-auto grid max-w-7xl gap-6 px-6 md:grid-cols-2 lg:px-12">
                    {[
                        { title: t("roles.farmer.t"), desc: t("roles.farmer.d"), to: "/signup?role=farmer", testid: "home-role-farmer", icon: <Tractor className="h-6 w-6" /> },
                        { title: t("roles.buyer.t"), desc: t("roles.buyer.d"), to: "/signup?role=buyer", testid: "home-role-buyer", icon: <ShieldCheck className="h-6 w-6" /> },
                    ].map((r) => (
                        <div key={r.testid} className="flex flex-col justify-between rounded-2xl bg-white p-8 shadow-[0_2px_12px_rgba(28,30,23,0.04)] transition-shadow hover:shadow-[0_8px_24px_rgba(201,79,50,0.08)]">
                            <div>
                                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#718B4A] text-white">{r.icon}</span>
                                <h3 className="mt-5 font-heading text-xl font-bold text-[#1C1E17]">{r.title}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-[#5A6052]">{r.desc}</p>
                            </div>
                            <Link to={r.to} className={buttonVariants({ className: "mt-6 w-fit bg-[#C94F32] text-white hover:bg-[#B04227]" })} data-testid={r.testid}>
                                {t("roles.cta")}
                            </Link>
                        </div>
                    ))}
                </div>
            </section>

            {/* All open orders */}
            {openOrders.length > 0 && (
                <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-12">
                    <div className="flex items-center justify-between">
                        <h2 className="font-heading text-2xl font-bold tracking-tight text-[#1C1E17]">{t("hero.card.title")}</h2>
                        <Link to="/signup" className={buttonVariants({ variant: "ghost", size: "sm", className: "text-[#C94F32]" })} data-testid="home-view-all-orders-link">
                            {t("orders.viewAll")}
                        </Link>
                    </div>
                    <div className="mt-6 grid gap-5 md:grid-cols-3">
                        {openOrders.map((o) => (
                            <Card key={o.order_code} className="rounded-2xl border-[#E8E2D9]">
                                <CardContent className="p-5">
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="font-heading text-base font-bold text-[#1C1E17]">{o.crop}</h3>
                                        <StatusBadge status={o.status} />
                                    </div>
                                    <p className="mt-2 text-2xl font-extrabold text-[#C94F32]">{inr(o.price_per_kg)}<span className="text-sm font-medium text-[#5A6052]">/kg</span></p>
                                    <div className="mt-3 space-y-1 text-xs text-[#5A6052]">
                                        <p>{kg(o.quantity_required_kg)} · {o.quality}</p>
                                        <p className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {o.delivery_location}</p>
                                        <p className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {t("orders.deadline")}: {o.deadline}</p>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </section>
            )}

            <Footer />
        </div>
    );
}
