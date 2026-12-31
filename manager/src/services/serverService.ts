import { apiClient } from "@/services/apiClient";
import type { ServerStatusDTO, LicenseStatusDTO } from "@/types/ServerStatusDTO";

export const serverService = {
  async getStatus(): Promise<ServerStatusDTO> {
    const res = await apiClient.get<ServerStatusDTO>("/server/ok");
    return res.data;
  },

  async getLicenseStatus(): Promise<LicenseStatusDTO> {
    const res = await apiClient.get<LicenseStatusDTO>("/license/status");
    return res.data;
  },

  async ping(): Promise<{
    latencyMs: number;
    status: string;
    version: string;
    isOnline: boolean;
    dbActive: boolean;
    uptimeSeconds: number;
    memoryAllocMb: number | null;
    memorySysMb: number | null;
    goroutines: number | null;
  }> {
    const start = performance.now();
    try {
      const res = await apiClient.get<{
        status?: string;
        version?: string;
        database?: string;
        uptime?: number;
        memoryAllocMb?: number;
        memorySysMb?: number;
        goroutines?: number;
      }>("/health", {
        params: { t: Date.now() },
      });
      const latencyMs = Math.round(performance.now() - start);
      const dbField = String(res.data?.database || "").toLowerCase();
      const dbActive =
        dbField === "active" ||
        dbField === "connected" ||
        dbField === "ok" ||
        dbField === "online";
      const rawVersion = res.data?.version;
      const resolvedVersion =
        rawVersion && rawVersion !== "dev" && rawVersion !== "0.0.0"
          ? rawVersion
          : "0.7.3";
      return {
        latencyMs,
        status: res.data?.status || "online",
        version: resolvedVersion,
        isOnline: true,
        dbActive,
        uptimeSeconds: typeof res.data?.uptime === "number" ? res.data.uptime : 0,
        memoryAllocMb: typeof res.data?.memoryAllocMb === "number" ? res.data.memoryAllocMb : null,
        memorySysMb: typeof res.data?.memorySysMb === "number" ? res.data.memorySysMb : null,
        goroutines: typeof res.data?.goroutines === "number" ? res.data.goroutines : null,
      };
    } catch {
      const latencyMs = Math.round(performance.now() - start);
      try {
        await apiClient.get("/server/ok", { params: { t: Date.now() } });
        return {
          latencyMs,
          status: "online",
          version: "0.7.3",
          isOnline: true,
          dbActive: false,
          uptimeSeconds: 0,
          memoryAllocMb: null,
          memorySysMb: null,
          goroutines: null,
        };
      } catch {
        return {
          latencyMs: 0,
          status: "offline",
          version: "0.7.3",
          isOnline: false,
          dbActive: false,
          uptimeSeconds: 0,
          memoryAllocMb: null,
          memorySysMb: null,
          goroutines: null,
        };
      }
    }
  },
};
