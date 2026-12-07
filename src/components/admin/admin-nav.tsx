"use client";

import { BarChart3, Building2, ConciergeBell, Inbox, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/requests", label: "Requests", icon: Inbox, badge: true },
  { href: "/admin/properties", label: "Properties", icon: Building2 },
  { href: "/admin/services", label: "Services", icon: ConciergeBell },
  { href: null, label: "Analytics", icon: BarChart3, soon: "M6" },
] as const;

/** Admin sidebar navigation (horizontal on small screens). */
export function AdminNav({ newCount }: { newCount: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        if (!item.href) {
          return (
            <span key={item.label} className="flex min-h-10 shrink-0 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground/60" title={`Coming in ${item.soon}`}>
              <Icon className="size-4" aria-hidden /> {item.label}
              <span className="ml-auto text-[0.65rem] font-semibold tracking-wide uppercase">soon</span>
            </span>
          );
        }
        const active = "exact" in item && item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-10 shrink-0 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary"}`}
          >
            <Icon className="size-4" aria-hidden /> {item.label}
            {"badge" in item && newCount > 0 && (
              <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-bold ${active ? "bg-white text-primary" : "bg-sky-600 text-white"}`} aria-label={`${newCount} new`}>
                {newCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
