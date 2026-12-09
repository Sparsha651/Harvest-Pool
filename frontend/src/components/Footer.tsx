import { Link } from "react-router-dom";
import { Sprout, Mail, Phone, MapPin } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

export function Footer() {
    const { t } = useLanguage();
    return (
        <footer className="bg-[#171B12] text-[#F7FAF4]" data-testid="site-footer">
            <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:px-12">
                <div className="sm:col-span-2">
                    <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C94F32] text-white">
                            <Sprout className="h-5 w-5" />
                        </span>
                        <span className="font-heading text-lg font-bold">
                            Harvest <span className="text-[#F28C28]">Pool</span>
                        </span>
                    </div>
                    <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#A2B097]">{t("footer.tagline")}</p>
                    <p className="mt-4 rounded-lg border border-[#2B3821] bg-[#1C2415] px-3 py-2 text-xs text-[#F28C28]">
                        {t("footer.demo")}
                    </p>
                </div>
                <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-[#A2B097]">{t("footer.quick")}</h3>
                    <ul className="mt-4 space-y-2.5 text-sm">
                        <li><Link className="text-[#F7FAF4] hover:text-[#F28C28]" to="/">{t("nav.home")}</Link></li>
                        <li><Link className="text-[#F7FAF4] hover:text-[#F28C28]" to="/signup">{t("nav.signup")}</Link></li>
                        <li><Link className="text-[#F7FAF4] hover:text-[#F28C28]" to="/login">{t("nav.login")}</Link></li>
                        <li><Link className="text-[#F7FAF4] hover:text-[#F28C28]" to="/admin-login">{t("nav.admin")}</Link></li>
                    </ul>
                </div>
                <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-[#A2B097]">{t("footer.contact")}</h3>
                    <ul className="mt-4 space-y-2.5 text-sm text-[#F7FAF4]">
                        <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-[#F28C28]" /> hello@harvestpool.in</li>
                        <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-[#F28C28]" /> +91 90000 00000</li>
                        <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#F28C28]" /> Bengaluru, Karnataka</li>
                    </ul>
                </div>
            </div>
            <div className="border-t border-[#2B3821] py-4 text-center text-xs text-[#A2B097]">
                © {new Date().getFullYear()} Harvest Pool. {t("footer.rights")}
            </div>
        </footer>
    );
}
