"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowUpRight } from "lucide-react";
import HeaderActions from "@/components/headerActions";

type NavLink = { href: string; label: string };

export default function SiteHeader({ siteName, tagline, logoUrl, links }: {
  siteName: string; tagline: string; logoUrl: string; links: NavLink[];
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);\n  useEffect(() => { document.body.style.overflow = mobileOpen ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [mobileOpen]);\n  useEffect(() => { setMobileOpen(false); }, [pathname]);
  const isActive = (href: string) => href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  return (
    <header className="sticky top-0 z-50 border-b border-[#e7e5e0]/80 bg-[#fffefa]/95 shadow-[0_8px_28px_-24px_rgba(16,45,39,.45)] backdrop-blur-xl">
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-3 px-4 sm:h-[5rem] sm:px-6 lg:px-8">
        <Link href="/" aria-label={siteName + " home"} className="group flex min-w-0 items-center gap-2.5 sm:gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#114B36] p-[2px] shadow-sm transition duration-200 group-hover:-translate-y-0.5 sm:h-11 sm:w-11">
            <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[12px] bg-white">
              <Image src={logoUrl} alt="" width={44} height={44} unoptimized className="h-full w-full object-contain" />
            </span>
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-display text-[1.05rem] font-semibold leading-tight tracking-tight text-[#102d27] sm:text-xl">{siteName}</span>
            <span className="mt-0.5 truncate text-[9px] font-semibold uppercase tracking-[.16em] text-[#8b7650] sm:text-[10px] sm:tracking-[.2em]">{tagline}</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 xl:flex">
          {links.map((link) => {
            const active = isActive(link.href);
            return <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined}
              className={"relative rounded-full px-3 py-2 text-[11px] font-bold tracking-[.08em] transition duration-200 2xl:px-3.5 2xl:text-xs " + (active ? "bg-[#102d27]/[.07] text-[#102d27]" : "text-[#625f57] hover:bg-[#102d27]/[.05] hover:text-[#1c6b4f]")}>
              {link.label}{active && <span className="absolute inset-x-4 -bottom-[1px] h-[2px] rounded-full bg-[#c6a15b]" />}
            </Link>;
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden sm:block"><HeaderActions /></div>
          <button type="button" onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen} aria-controls="mobile-site-navigation"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#102d27]/10 bg-white text-[#102d27] shadow-sm transition hover:border-[#c6a15b]/60 hover:bg-[#f5f1e8] xl:hidden">
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <>
        <button type="button" aria-label="Close navigation menu" onClick={() => setMobileOpen(false)} className="mobile-nav-scrim xl:hidden" />
        <nav id="mobile-site-navigation" aria-label="Mobile navigation" className="mobile-site-drawer absolute inset-x-0 top-full z-[70] border-t border-[#e7e5e0] bg-[#FAF7F0] px-4 pb-5 pt-3 shadow-[0_24px_35px_-25px_rgba(16,45,39,.5)] xl:hidden">
          <div className="mx-auto grid max-w-7xl gap-1">
            {links.map((link) => {
              const active = isActive(link.href);
              return <Link key={link.href} href={link.href} onClick={() => setMobileOpen(false)} aria-current={active ? "page" : undefined}
                className={"flex min-h-12 items-center justify-between rounded-xl px-4 text-sm font-semibold transition " + (active ? "bg-[#102d27] text-[#fffefa]" : "text-[#3f5148] hover:bg-[#f2efe7]")}>
                {link.label}{active && <ArrowUpRight className="h-4 w-4 text-[#e7c98d]" />}
              </Link>;
            })}
            <div className="mt-2 border-t border-[#e7e5e0] pt-3 sm:hidden"><HeaderActions /></div>
          </div>
        </nav>
        </>
      )}
    </header>
  );
}
