"use client";

import { useEffect } from "react";

const SESSION_VISIT_KEY = "toolix_visit_tracked_v3";
const SESSION_IP_CACHE_KEY = "toolix_dualstack_ips_v1";
const LIVE_CHANNEL_NAME = "toolix-crm-live";

interface CachedDualStackIps {
  ipv4?: string;
  ipv6?: string;
}

let inMemoryIpsPromise: Promise<CachedDualStackIps> | null = null;

async function fetchJsonIpWithTimeout(url: string): Promise<string | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2400);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return undefined;
    const json = (await res.json()) as { ip?: string };
    return typeof json?.ip === "string" && json.ip.trim()
      ? json.ip.trim()
      : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveClientDualStackIps(): Promise<CachedDualStackIps> {
  if (typeof window === "undefined") return {};

  try {
    const cached = sessionStorage.getItem(SESSION_IP_CACHE_KEY);
    if (cached) {
      return JSON.parse(cached) as CachedDualStackIps;
    }
  } catch {
    // ignore
  }

  if (!inMemoryIpsPromise) {
    inMemoryIpsPromise = (async () => {
      const [ipv4, ipv6] = await Promise.all([
        fetchJsonIpWithTimeout("https://api4.ipify.org?format=json"),
        fetchJsonIpWithTimeout("https://api6.ipify.org?format=json"),
      ]);
      const result: CachedDualStackIps = {};
      if (ipv4) result.ipv4 = ipv4;
      if (ipv6 && ipv6.includes(":")) result.ipv6 = ipv6;
      try {
        sessionStorage.setItem(SESSION_IP_CACHE_KEY, JSON.stringify(result));
      } catch {
        // ignore
      }
      return result;
    })();
  }

  return inMemoryIpsPromise;
}

export function getClientEnvSnapshot(): {
  timezone?: string;
  language?: string;
  screen?: string;
  network?: string;
} {
  if (typeof window === "undefined") return {};

  let timezone: string | undefined;
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    // ignore
  }

  const language = navigator.language || undefined;
  const screen =
    window.screen?.width && window.screen?.height
      ? `${window.screen.width}×${window.screen.height}`
      : undefined;

  const navConn = (
    navigator as Navigator & {
      connection?: { effectiveType?: string };
    }
  ).connection;
  const network = navConn?.effectiveType
    ? navConn.effectiveType.toUpperCase()
    : undefined;

  return { timezone, language, screen, network };
}

export async function getClientTelemetryHeaders(): Promise<
  Record<string, string>
> {
  const [ips, env] = await Promise.all([
    resolveClientDualStackIps(),
    Promise.resolve(getClientEnvSnapshot()),
  ]);

  const headers: Record<string, string> = {};
  if (ips.ipv4) headers["x-client-ipv4"] = ips.ipv4;
  if (ips.ipv6) headers["x-client-ipv6"] = ips.ipv6;
  if (env.timezone) headers["x-client-tz"] = env.timezone;
  if (env.language) headers["x-client-lang"] = env.language;
  if (env.screen) headers["x-client-screen"] = env.screen;
  if (env.network) headers["x-client-net"] = env.network;
  return headers;
}

export function notifyAdminCrmLive(): void {
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(LIVE_CHANNEL_NAME);
      ch.postMessage("ping");
      ch.close();
    }
  } catch {
    // ignore unsupported environments
  }
}

export function AnalyticsTracker() {
  useEffect(() => {
    try {
      const ua = navigator.userAgent || "";
      if (/bot|crawler|spider|lighthouse|headless/i.test(ua)) {
        return;
      }
      if (sessionStorage.getItem(SESSION_VISIT_KEY)) {
        // Warm dual-stack IP cache silently if not present yet
        void resolveClientDualStackIps();
        return;
      }
    } catch {
      // ignore storage errors
    }

    const timer = setTimeout(async () => {
      try {
        if (sessionStorage.getItem(SESSION_VISIT_KEY)) return;
        sessionStorage.setItem(SESSION_VISIT_KEY, "1");
      } catch {
        // ignore
      }

      const [ips, env] = await Promise.all([
        resolveClientDualStackIps(),
        Promise.resolve(getClientEnvSnapshot()),
      ]);

      const fullPath = `${window.location.pathname || "/"}${
        window.location.search || ""
      }`;

      const payload = JSON.stringify({
        path: fullPath,
        referrer: document.referrer || "",
        ipv4: ips.ipv4,
        ipv6: ips.ipv6,
        timezone: env.timezone,
        language: env.language,
        screen: env.screen,
        network: env.network,
      });

      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      })
        .then(() => notifyAdminCrmLive())
        .catch(() => {});
    }, 900);

    return () => clearTimeout(timer);
  }, []);

  return null;
}
