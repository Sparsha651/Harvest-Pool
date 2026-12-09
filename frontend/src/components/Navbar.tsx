import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Sprout, LogOut } from "lucide-react";
import { apiPost } from "@/lib/api";
import { useMe, dashboardPath } from "@/lib/useMe";
import { LANGUAGES, useLanguage } from "@/lib/i18n";
import { buttonVariants } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationsBell } from "@/components/NotificationsBell";

export function LanguageSelector() {
    const { lang, setLanguage, t } = useLanguage();
    return (
        <Select value={lang} onValueChange={(value: string) => setLanguage(value)}>
            <SelectTrigger
                size="sm"
                className="w-[9.5rem] gap-2 border-[#E8E2D9] bg-white"
                data-testid="language-select"
                aria-label={t("nav.language")}
            >
                <SelectValue>{(v: string) => LANGUAGES.find((l) => l.code === v)?.label ?? "English"}</SelectValue>
            </SelectTrigger>
            <SelectContent>
                {LANGUAGES.map((l) => (
                    <SelectItem key={l.code} value={l.code} data-testid={`language-option-${l.code}`}>
                        {l.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

export function Navbar() {
    const { t } = useLanguage();
    const { data: user } = useMe();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const logout = useMutation({
        mutationFn: () => apiPost("/auth/logout"),
        onSuccess: async () => {
            queryClient.clear();
            window.location.assign("/");
        },
    });

    return (
        <header className="sticky top-0 z-50 w-full border-b border-[#EDE6DC] bg-white/95 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-12">
                <Link to="/" className="flex items-center gap-2.5" data-testid="navbar-brand-link">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C94F32] text-white">
                        <Sprout className="h-5 w-5" />
                    </span>
                    <span className="font-heading text-lg font-bold tracking-tight text-[#1C1E17]">
                        Harvest <span className="text-[#C94F32]">Pool</span>
                    </span>
                </Link>

                <div className="flex items-center gap-2 sm:gap-3">
                    <LanguageSelector />
                    {user ? (
                        <>
                            {user.role !== "admin" && <NotificationsBell />}
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    className="flex items-center gap-2 rounded-full border border-[#E8E2D9] bg-white py-1 pl-1 pr-3 text-sm font-medium text-[#1C1E17] hover:border-[#C94F32]/40"
                                    data-testid="navbar-user-menu"
                                >
                                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#718B4A] text-xs font-bold text-white">
                                        {user.name.slice(0, 1).toUpperCase()}
                                    </span>
                                    <span className="hidden max-w-[7rem] truncate sm:block">{user.name}</span>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-52">
                                    <DropdownMenuItem onClick={() => navigate(dashboardPath(user.role))} data-testid="navbar-dashboard-link">
                                        {t(dashboardPath(user.role) === "/farmer" ? "nav.farmer" : dashboardPath(user.role) === "/buyer" ? "nav.buyer" : "nav.admin")}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        variant="destructive"
                                        onClick={() => logout.mutate()}
                                        data-testid="navbar-logout-button"
                                    >
                                        <LogOut className="h-4 w-4" /> {t("nav.logout")}
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </>
                    ) : (
                        <>
                            <Link to="/login" className={buttonVariants({ variant: "ghost", size: "sm", className: "hidden sm:inline-flex" })} data-testid="navbar-login-link">
                                {t("nav.login")}
                            </Link>
                            <Link to="/signup" className={buttonVariants({ size: "sm", className: "bg-[#C94F32] text-white hover:bg-[#B04227]" })} data-testid="navbar-signup-link">
                                {t("nav.signup")}
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}
