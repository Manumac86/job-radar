"use client";

import {
  Briefcase,
  Building2,
  ChartNoAxesColumn,
  Gauge,
  KanbanSquare,
  MessageSquareReply,
  Rss,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

interface NavEntry {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Which count, if any, the entry shows (redesign D1). */
  count?: keyof NavCountsView;
}

/** The counts the rail shows: what needs the owner there. */
export interface NavCountsView {
  offersToReview: number;
  liveApplications: number;
  /** Things due on Today; interviews and waiting items are not counted (redesign group 6). */
  todayDue: number;
}

/*
 * Grouped by what the owner is doing (redesign D1). An entry appears only when its screen
 * exists: Today, Companies, Interview prep and Metrics are added by the changes that build them.
 */
const GROUPS: { label: string | null; entries: NavEntry[] }[] = [
  { label: null, entries: [{ href: "/", label: "Today", icon: Gauge, count: "todayDue" }] },
  {
    label: "Search",
    entries: [
      { href: "/offers", label: "Offers", icon: Briefcase, count: "offersToReview" },
      { href: "/companies", label: "Companies", icon: Building2 },
      { href: "/people", label: "People", icon: Users },
    ],
  },
  {
    label: "Process",
    entries: [
      { href: "/pipeline", label: "Pipeline", icon: KanbanSquare, count: "liveApplications" },
      { href: "/quick-reply", label: "Quick reply", icon: MessageSquareReply },
      { href: "/metrics", label: "Metrics", icon: ChartNoAxesColumn },
    ],
  },
];

const FOOT: NavEntry[] = [
  { href: "/sources", label: "Sources", icon: Rss },
  { href: "/settings", label: "Settings", icon: Settings },
];

const COUNT_LABELS: Record<keyof NavCountsView, string> = {
  offersToReview: "to review",
  liveApplications: "live",
  todayDue: "due",
};

/** The radar mark, drawn as a chart reticle: rings, a sweep and one object under the eye. */
export function RadarMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1" opacity="0.55" />
      <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="1" opacity="0.35" />
      <path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" stroke="currentColor" strokeWidth="1" />
      <path d="M12 12 18.4 5.6" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <circle cx="16.2" cy="8.6" r="1.6" fill="var(--sidebar-primary)" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" />
    </svg>
  );
}

export function AppSidebar({ counts }: { counts: NavCountsView }) {
  const pathname = usePathname();
  // On a phone the sidebar opens over the page: choosing a page closes it (job-dashboard spec).
  const { isMobile, setOpenMobile } = useSidebar();
  const item = ({ href, label, icon: Icon, count }: NavEntry) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    const n = count ? counts[count] : 0;
    return (
      <SidebarMenuItem key={href}>
        <SidebarMenuButton
          asChild
          isActive={active}
          tooltip={label}
          className="h-9 text-sidebar-foreground data-[active=true]:font-medium"
        >
          <Link href={href} onClick={() => isMobile && setOpenMobile(false)}>
            <Icon aria-hidden className={active ? "text-sidebar-primary" : undefined} />
            <span>{label}</span>
          </Link>
        </SidebarMenuButton>
        {count && n > 0 ? (
          <SidebarMenuBadge
            aria-label={`${n} ${COUNT_LABELS[count]}`}
            className="top-2 text-sidebar-foreground tabular-nums"
          >
            {n}
          </SidebarMenuBadge>
        ) : null}
      </SidebarMenuItem>
    );
  };
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2.5 px-2 py-2 text-sidebar-accent-foreground">
          <RadarMark className="size-6 shrink-0" />
          <span className="font-display text-xl leading-none group-data-[collapsible=icon]:hidden">
            Job Radar
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {GROUPS.map((g) => (
          <SidebarGroup key={g.label ?? "top"} className="py-1">
            {g.label ? (
              <SidebarGroupLabel className="text-muted-foreground">{g.label}</SidebarGroupLabel>
            ) : null}
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5" aria-label={g.label ?? "Home"}>
                {g.entries.map(item)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu className="gap-0.5" aria-label="System">
          {FOOT.map(item)}
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
