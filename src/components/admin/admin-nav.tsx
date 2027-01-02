"use client";

import { BarChart3, Building2, ConciergeBell, Inbox, LayoutDashboard, MapPinned } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/requests", label: "Requests", icon: Inbox, badge: true },
  { href: "/admin/properties", label: "Properties", icon: Building2 },
  { href: "/admin/services", label: "Services", icon: ConciergeBell },
  { href: "/admin/local-guide", label: "Local guide", icon: MapPinned },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
] as const;

/** Admin navigation on the navy sidebar (horizontal on small screens). */
export function AdminNav({ newCount }: { newCount: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = "exact" in item && item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`relative flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-gold-2/60 focus-visible:outline-none ${
              active ? "bg-white/10 text-white" : "text-rail-ink hover:bg-white/5 hover:text-white"
            }`}
          >
            {/* Gold marker on the active page (decorative; aria-current carries the meaning). */}
            {active && <span className="absolute inset-y-2 left-0 hidden w-[3px] rounded-r-full bg-gold-2 lg:block" aria-hidden />}
            <Icon className={`size-[1.1rem] ${active ? "text-gold-2" : ""}`} aria-hidden /> {item.label}
            {"badge" in item && newCount > 0 && (
              <span className="ml-auto rounded-full bg-gold-2 px-2 py-0.5 text-xs font-bold text-deep tabular-nums" aria-label={`${newCount} new`}>
                {newCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
