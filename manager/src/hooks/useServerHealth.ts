import { useState, useEffect, useCallback } from "react";
import { serverService } from "@/services/serverService";

const UPTIME_STORAGE_KEY = "painel_server_uptime_start";

function getStoredServerStartTime(): number {
  try {
    const stored =
      localStorage.getItem(UPTIME_STORAGE_KEY) ||
      localStorage.getItem("evolution_server_uptime_start");
    if (stored) {
      const val = Number(stored);
      if (!isNaN(val) && val > 0 && val < Date.now()) {
        return val;
      }
    }
  } catch {
    // ignore
  }
  return Date.now();
}

export function formatServerUptime(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return "0s";
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0 || hours > 0 || days > 0) parts.push(`${minutes}m`);
  parts.push(`${seconds.toString().padStart(2, "0")}s`);

  return parts.join(" ");
}

export function useServerHealth(initialOnline = true) {
  const [latency, setLatency] = useState<number | null>(null);
  const [isOnline, setIsOnline] = useState(initialOnline);
  const [isDbActive, setIsDbActive] = useState(true);
  const [version, setVersion] = useState("v0.7.3");
  const [memoryAllocMb, setMemoryAllocMb] = useState<number | null>(null);
  const [memorySysMb, setMemorySysMb] = useState<number | null>(null);
  const [goroutines, setGoroutines] = useState<number | null>(null);
  const [testing, setTesting] = useState(false);

  const [uptimeSeconds, setUptimeSeconds] = useState<number>(() => {
    const startTime = getStoredServerStartTime();
    return Math.max(0, Math.floor((Date.now() - startTime) / 1000));
  });

  const checkPing = useCallback(async () => {
    setTesting(true);
    try {
      const res = await serverService.ping();
      setLatency(res.latencyMs);
      setIsOnline(res.isOnline);
      setIsDbActive(res.dbActive);
      setMemoryAllocMb(res.memoryAllocMb);
      setMemorySysMb(res.memorySysMb);
      setGoroutines(res.goroutines);
      if (res.version) setVersion(`v${res.version}`);
      if (res.uptimeSeconds > 0) {
        setUptimeSeconds(res.uptimeSeconds);
        try {
          const inferredStartTime = Date.now() - res.uptimeSeconds * 1000;
          localStorage.setItem(UPTIME_STORAGE_KEY, String(inferredStartTime));
        } catch {
          // ignore
        }
      }
    } catch {
      setIsOnline(false);
      setIsDbActive(false);
      setLatency(null);
      setMemoryAllocMb(null);
      setMemorySysMb(null);
      setGoroutines(null);
    } finally {
      setTesting(false);
    }
  }, []);

  useEffect(() => {
    checkPing();
    const interval = setInterval(checkPing, 5000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        checkPing();
      }
    };
    window.addEventListener("focus", checkPing);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", checkPing);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [checkPing]);

  useEffect(() => {
    if (!isOnline) return;
    const ticker = setInterval(() => {
      setUptimeSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(ticker);
  }, [isOnline]);

  return {
    online: isOnline,
    isOnline,
    isDbActive,
    latency,
    version,
    uptimeSeconds,
    memoryAllocMb,
    memorySysMb,
    goroutines,
    testing,
    loading: testing,
    checkPing,
  };
}
