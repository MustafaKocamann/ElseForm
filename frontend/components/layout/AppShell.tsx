"use client";

import { useEffect, type ReactNode } from "react";
import { Navigation, type NavigationProps } from "./Navigation";

export function AppShell({
  children,
  ...navigation
}: NavigationProps & { children: ReactNode }) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = document.documentElement;
    // Some mobile keyboards shrink only the visual viewport. Leave pinch zoom alone.
    function resize() {
      if (viewport && viewport.scale !== 1) return;
      root.style.setProperty(
        "--ef-viewport",
        `${viewport?.height ?? window.innerHeight}px`,
      );
      const field = document.activeElement;
      if (
        field instanceof HTMLInputElement ||
        field instanceof HTMLTextAreaElement
      ) {
        field.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    }
    const target = viewport ?? window;
    target.addEventListener("resize", resize);
    return () => {
      target.removeEventListener("resize", resize);
      root.style.removeProperty("--ef-viewport");
    };
  }, []);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Ana içeriğe geç
      </a>
      <Navigation {...navigation} />
      <div className="page-scroll">
        <main id="main" tabIndex={-1} className="page-width mx-auto py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
