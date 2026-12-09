import type { ReactNode } from "react";
import { motion } from "motion/react";

export function StatCard({
    label,
    value,
    icon,
    tone = "default",
    testid,
}: {
    label: string;
    value: string | number;
    icon: ReactNode;
    tone?: "default" | "terracotta" | "olive" | "pumpkin";
    testid?: string;
}) {
    const tones: Record<string, string> = {
        default: "bg-[#FFF3E8] text-[#C94F32]",
        terracotta: "bg-[#C94F32] text-white",
        olive: "bg-[#718B4A] text-white",
        pumpkin: "bg-[#F28C28] text-white",
    };
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-[0_2px_12px_rgba(28,30,23,0.04)] transition-transform hover:-translate-y-0.5"
            data-testid={testid}
        >
            <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#5A6052]">{label}</span>
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</span>
            </div>
            <p className="font-heading text-2xl font-extrabold tracking-tight text-[#1C1E17]" data-value>{value}</p>
        </motion.div>
    );
}
