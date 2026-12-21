"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";

import AppSidebar, { type SidebarPage } from "./AppSidebar";
import { FALLBACK_SHOWS } from "@/lib/meta";
import type { Show } from "@/lib/api";

/* Sidebar plus a content column, for pages that aren't a channel guide. */
export default function PageShell({
  page,
  children,
}: {
  page: SidebarPage;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <div className="min-h-dvh bg-background lg:flex">
      <AppSidebar
        shows={FALLBACK_SHOWS as Show[]}
        slug=""
        page={page}
        onSelect={(s) => router.push(`/${s}`)}
      />
      <main id="main" className="min-w-0 flex-1">
        <div className="mx-auto max-w-[920px] px-4 md:px-10">{children}</div>
      </main>
    </div>
  );
}
