// Display formatters — INR currency and kilograms, Indian digit grouping.
export function inr(n: number): string {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: Number.isInteger(n) ? 0 : 2,
    }).format(n);
}

export function kg(n: number): string {
    return `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(n)} kg`;
}

export function num(n: number): string {
    return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(n);
}

export function daysUntil(deadline: string): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(deadline + "T00:00:00");
    return Math.round((end.getTime() - today.getTime()) / 86_400_000);
}

export function timeAgo(iso: string | null): string {
    if (!iso) return "";
    const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (seconds < 60) return "just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
}
