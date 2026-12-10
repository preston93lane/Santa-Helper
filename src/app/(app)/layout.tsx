import { Suspense } from "react";
import { BottomNav } from "@/components/BottomNav";

/**
 * The page scrolls inside its own box and the tab bar sits under it as a normal block,
 * instead of being position: fixed. iOS 26 Safari moves fixed bottom bars when its
 * toolbar shows or hides, which left the bar floating mid-screen.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
        <div className="mx-auto flex min-h-full max-w-xl flex-col pb-6">{children}</div>
      </div>
      <Suspense>
        <BottomNav />
      </Suspense>
    </div>
  );
}
