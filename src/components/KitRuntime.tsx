"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    __tasteKitLoaded?: boolean;
  }
}

export function KitRuntime() {
  useEffect(() => {
    if (typeof window === "undefined" || window.__tasteKitLoaded) return;
    window.__tasteKitLoaded = true;

    const loadModule = (url: string) =>
      new Function("u", "return import(u)")(url) as Promise<unknown>;

    const loadClassic = (url: string) =>
      new Promise<void>((resolve) => {
        const s = document.createElement("script");
        s.src = url;
        s.async = false;
        s.onload = () => resolve();
        s.onerror = () => resolve();
        document.head.appendChild(s);
      });

    (async () => {
      await loadClassic("/assets/backgrounds/backgrounds.js");
      await Promise.all([
        loadModule("/assets/system.js").catch(() => undefined),
        loadModule("/assets/motion/motion.js").catch(() => undefined),
        loadModule("/assets/layout/layout.js").catch(() => undefined),
      ]);
    })();
  }, []);

  return null;
}
