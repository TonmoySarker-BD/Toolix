"use client";

import { useEffect } from "react";

const SESSION_VISIT_KEY = "toolix_visit_tracked_v1";

export function AnalyticsTracker() {
  useEffect(() => {
    try {
      // Skip headless crawlers / Lighthouse audits so page load metrics remain untouched
      const ua = navigator.userAgent || "";
      if (/bot|crawler|spider|lighthouse|headless/i.test(ua)) {
        return;
      }
      if (sessionStorage.getItem(SESSION_VISIT_KEY)) {
        return;
      }
      sessionStorage.setItem(SESSION_VISIT_KEY, "1");
    } catch {
      // ignore storage errors
    }

    const timer = setTimeout(() => {
      const payload = JSON.stringify({
        path: window.location.pathname || "/",
        referrer: document.referrer || "",
      });

      if (typeof navigator.sendBeacon === "function") {
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon("/api/track", blob);
      } else {
        fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  return null;
}
