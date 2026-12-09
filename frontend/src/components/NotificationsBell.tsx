import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check } from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { NotificationItem } from "@/types";
import { cn } from "@/lib/utils";

export function NotificationsBell() {
    const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    const queryClient = useQueryClient();

    const { data: items = [] } = useQuery<NotificationItem[]>({
        queryKey: ["notifications"],
        queryFn: () => apiGet<NotificationItem[]>("/notifications"),
        refetchInterval: 4_000, // live listener: new notifications appear promptly without refresh
    });

    const markRead = useMutation({
        mutationFn: (id: string) => apiPost(`/notifications/${id}/read`),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    });
    const markAll = useMutation({
        mutationFn: () => apiPost("/notifications/read-all"),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    });

    const unread = items.filter((n) => !n.read).length;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E8E2D9] bg-white text-[#1C1E17] hover:border-[#C94F32]/40"
                aria-label={t("dash.notifications")}
                data-testid="notifications-bell-button"
            >
                <Bell className="h-4 w-4" />
                {unread > 0 && (
                    <span
                        className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C94F32] px-1 text-[10px] font-bold text-white"
                        data-testid="notifications-unread-count"
                    >
                        {unread}
                    </span>
                )}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-0" data-testid="notifications-panel">
                <div className="flex items-center justify-between border-b border-[#E8E2D9] px-4 py-3">
                    <span className="font-heading text-sm font-bold text-[#1C1E17]">{t("dash.notifications")}</span>
                    {unread > 0 && (
                        <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => markAll.mutate()}
                            className="text-[#718B4A]"
                            data-testid="notifications-mark-all-button"
                        >
                            <Check className="h-3.5 w-3.5" /> {t("dash.markAllRead")}
                        </Button>
                    )}
                </div>
                <div className="max-h-80 overflow-y-auto">
                    {items.length === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-[#5A6052]">{t("dash.noNotifications")}</p>
                    ) : (
                        items.map((n) => (
                            <button
                                key={n.id}
                                onClick={() => !n.read && markRead.mutate(n.id)}
                                className={cn(
                                    "block w-full border-b border-[#EFE9DF] px-4 py-3 text-left transition-colors hover:bg-[#FFF3E8]/60",
                                    !n.read && "bg-[#FFF3E8]",
                                )}
                                data-testid={`notification-item-${n.id}`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <span className="text-sm font-semibold text-[#1C1E17]">{n.title}</span>
                                    {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#C94F32]" />}
                                </div>
                                <p className="mt-0.5 text-xs leading-relaxed text-[#5A6052]">{n.message}</p>
                                <p className="mt-1 text-[10px] uppercase tracking-wide text-[#9A938A]">{timeAgo(n.created_at)}</p>
                            </button>
                        ))
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}
