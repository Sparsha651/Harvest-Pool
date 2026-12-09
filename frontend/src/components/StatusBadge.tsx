import { useLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
    open: "bg-emerald-50 text-emerald-800 border-emerald-200",
    shortage_window: "bg-amber-50 text-amber-800 border-amber-200",
    completed: "bg-[#F2F6ED] text-[#4D5E37] border-[#718B4A]/40",
    cancelled: "bg-red-50 text-red-700 border-red-200",
    pending: "bg-amber-50 text-amber-800 border-amber-200",
    approved: "bg-[#F2F6ED] text-[#4D5E37] border-[#718B4A]/40",
    rejected: "bg-red-50 text-red-700 border-red-200",
    accepted: "bg-[#FFF3E8] text-[#913821] border-[#F28C28]/40",
    unpaid: "bg-stone-50 text-stone-600 border-stone-200",
    paid: "bg-[#F2F6ED] text-[#4D5E37] border-[#718B4A]/40",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
    const { t } = useLanguage();
    return (
        <span
            className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                STYLES[status] ?? "bg-stone-50 text-stone-600 border-stone-200",
                className,
            )}
            data-testid={`status-badge-${status}`}
        >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {t(`status.${status}`)}
        </span>
    );
}
