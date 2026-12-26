"use client";

import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";
import Footer from "./Footer";
import PageWrapper from "./PageWrapper";
import ChatWidget from "@/components/chat/ChatWidget";
import CatWidget from "@/components/animations/CatWidget";
import FestivalDecor from "@/components/fx/FestivalDecor";
import { usePageView } from "@/hooks/useTracking";

export default function ClientShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");
  usePageView(isAdmin ? null : pathname);

  if (isAdmin) {
    return <>{children}</>;
  }

  return (
    <div id="top" className="relative isolate flex flex-col">
      <Sidebar />
      <FestivalDecor />
      <main className="flex-1 md:pt-20">
        <PageWrapper>{children}</PageWrapper>
        <Footer />
      </main>
      {/* Lives in the shell, not a page, so it keeps its walk across navigation */}
      <CatWidget />
      <ChatWidget />
    </div>
  );
}
