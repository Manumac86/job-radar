"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** 7, 30 or 90 days, and "All" where a page offers it (Metrics). */
export function PeriodSelect({
  value,
  withAll = false,
}: {
  value: number | "all";
  withAll?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <Tabs
      value={String(value)}
      onValueChange={(v) => {
        const next = new URLSearchParams(params.toString());
        next.set("period", v);
        router.replace(`${pathname}?${next.toString()}`, { scroll: false });
      }}
    >
      <TabsList aria-label="Period">
        <TabsTrigger value="7">7 days</TabsTrigger>
        <TabsTrigger value="30">30 days</TabsTrigger>
        <TabsTrigger value="90">90 days</TabsTrigger>
        {withAll ? <TabsTrigger value="all">All</TabsTrigger> : null}
      </TabsList>
    </Tabs>
  );
}
