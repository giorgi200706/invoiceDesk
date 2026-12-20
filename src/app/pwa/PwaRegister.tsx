"use client";

import { useEffect } from "react";
import { BASE_PATH } from "@/lib/site";

/** Registers the service worker (production only: in dev it would cache hot-reload files). */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const scope = BASE_PATH + "/";
    navigator.serviceWorker
      // ?v= = this build: a new build is a new worker URL, and it drops the old caches (sw.js)
      .register(`${BASE_PATH}/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID ?? "0"}`, { scope })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // Hand over what this page already loaded, so it also opens offline.
        const urls = [location.href.split("#")[0], ...performance.getEntriesByType("resource").map((e) => e.name)];
        reg.active?.postMessage({ type: "cache-urls", urls });
      })
      .catch(() => {});
  }, []);
  return null;
}
