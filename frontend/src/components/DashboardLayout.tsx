import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Sprout, LogOut, Menu, Languages } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiPost } from "@/lib/api";
import { LANGUAGES, useLanguage } from "@/lib/i18n";
import { NotificationsBell } from "@/components/NotificationsBell";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface NavItem {
    key: string;
    label: string;
    icon: ReactNode;
}

interface DashboardLayoutProps {
    title: string;
    navItems: NavItem[];
    active: string;
    onNavigate: (key: string) => void;
    userName: string;
    roleLabel: string;
    children: ReactNode;
}

function SidebarInner({
    navItems,
    active,
    onNavigate,
}: Pick<DashboardLayoutProps, "navItems" | "active" | "onNavigate">) {
    return (
        <nav className="flex flex-1 flex-col gap-1" data-testid="dashboard-sidebar-nav">
            {navItems.map((item) => (
                <button
                    key={item.key}
                    onClick={() => onNavigate(item.key)}
                    className={cn(
                        "relative flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors",
                        active === item.key
                            ? "bg-[#2F3D24] text-[#F5F8F2]"
                            : "text-[#9FB093] hover:bg-[#232d1a] hover:text-[#F5F8F2]",
                    )}
                    data-testid={`sidebar-item-${item.key}`}
                >
                    {active === item.key && (
                        <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#F28C28]" />
                    )}
                    {item.icon}
                    {item.label}
                </button>
            ))}
        </nav>
    );
}

export function DashboardLayout({
    title,
    navItems,
    active,
    onNavigate,
    userName,
    roleLabel,
    children,
}: DashboardLayoutProps) {
    const { t, lang, setLanguage } = useLanguage();
    const [mobileOpen, setMobileOpen] = useState(false);
    const queryClient = useQueryClient();
    const logout = useMutation({
        mutationFn: () => apiPost("/auth/logout"),
        onSuccess: () => {
            queryClient.clear();
            window.location.assign("/");
        },
    });

    const sidebarBody = (inSheet: boolean) => (
        <div className="flex h-full flex-col justify-between">
            <div>
                <Link to="/" className="flex items-center gap-2.5 px-4 py-1">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C94F32] text-white">
                        <Sprout className="h-5 w-5" />
                    </span>
                    {inSheet ? (
                        <SheetTitle className="font-heading text-base font-bold text-[#F5F8F2]">
                            Harvest <span className="text-[#F28C28]">Pool</span>
                        </SheetTitle>
                    ) : (
                        <span className="font-heading text-base font-bold text-[#F5F8F2]">
                            Harvest <span className="text-[#F28C28]">Pool</span>
                        </span>
                    )}
                </Link>
                <div className="mt-6">
                    <SidebarInner navItems={navItems} active={active} onNavigate={(k) => { onNavigate(k); setMobileOpen(false); }} />
                </div>
            </div>
            <div className="space-y-3 px-2">
                <Select value={lang} onValueChange={(v: string) => setLanguage(v)}>
                    <SelectTrigger
                        size="sm"
                        className="w-full gap-2 border-[#2B3821] bg-[#232d1a] text-[#F5F8F2]"
                        data-testid="sidebar-language-select"
                        aria-label={t("nav.language")}
                    >
                        <Languages className="h-4 w-4 text-[#9FB093]" />
                        <SelectValue>{(v: string) => LANGUAGES.find((l) => l.code === v)?.label ?? "English"}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        {LANGUAGES.map((l) => (
                            <SelectItem key={l.code} value={l.code}>{l.label}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <div className="flex items-center justify-between rounded-xl bg-[#232d1a] px-3 py-2.5">
                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#F5F8F2]" data-testid="sidebar-user-name">{userName}</p>
                        <p className="text-xs text-[#9FB093]">{roleLabel}</p>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => logout.mutate()}
                        className="text-[#9FB093] hover:text-[#F5F8F2]"
                        aria-label={t("nav.logout")}
                        data-testid="sidebar-logout-button"
                    >
                        <LogOut className="h-4 w-4" />
                    </Button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="flex min-h-svh bg-[#FAF8F5]" data-testid="dashboard-layout">
            {/* Desktop sidebar */}
            <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col justify-between border-r border-[#2B3821] bg-[#1C2415] py-6 lg:flex">
                {sidebarBody(false)}
            </aside>

            {/* Mobile top bar + drawer */}
            <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-center justify-between gap-2 bg-[#1C2415] px-4 py-3 lg:hidden">
                    <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                        <SheetTrigger
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#F5F8F2] hover:bg-[#232d1a]"
                            aria-label="Menu"
                            data-testid="sidebar-mobile-menu-button"
                        >
                            <Menu className="h-5 w-5" />
                        </SheetTrigger>
                        <SheetContent side="left" className="w-72 border-[#2B3821] bg-[#1C2415] p-4">
                            {sidebarBody(true)}
                        </SheetContent>
                    </Sheet>
                    <span className="font-heading text-base font-bold text-[#F5F8F2]">{title}</span>
                    <NotificationsBell />
                </div>

                {/* Desktop top bar */}
                <div className="hidden items-center justify-between border-b border-[#EDE6DC] bg-white px-8 py-4 lg:flex">
                    <div>
                        <h1 className="font-heading text-xl font-bold tracking-tight text-[#1C1E17]" data-testid="dashboard-title">{title}</h1>
                        <p className="text-sm text-[#5A6052]">{t("dash.welcome")}, {userName} · {roleLabel}</p>
                    </div>
                    <NotificationsBell />
                </div>

                <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
            </div>
        </div>
    );
}
