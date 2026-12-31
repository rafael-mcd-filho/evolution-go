import { useState, useEffect, useCallback } from "react";
import { instancesService } from "@/services/instancesService";
import type { InstanceDTO, CreateInstancePayload, ConnectInstanceOptions } from "@/types/InstanceDTO";

let sharedInstances: InstanceDTO[] = [];
let sharedLoading = true;
let sharedError: string | null = null;
let inFlightPromise: Promise<InstanceDTO[]> | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function updateSharedInstances(updater: (prev: InstanceDTO[]) => InstanceDTO[]) {
  sharedInstances = updater(sharedInstances);
  notifyListeners();
}

async function refreshSharedInstancesSilently() {
  try {
    if (!inFlightPromise) {
      inFlightPromise = instancesService.getAll().finally(() => {
        inFlightPromise = null;
      });
    }
    const data = await inFlightPromise;
    sharedInstances = data;
    sharedError = null;
    sharedLoading = false;
    notifyListeners();
  } catch {
    // silent refresh
  }
}

export function applyRealtimeWsEvent(rawMsg: any) {
  try {
    const outer = typeof rawMsg === "string" ? JSON.parse(rawMsg) : rawMsg;
    const payload =
      typeof outer?.payload === "string"
        ? JSON.parse(outer.payload)
        : outer?.payload || outer;
    if (!payload || typeof payload !== "object") return;

    const eventName = String(payload.event || "").trim();
    const instanceId = String(payload.instanceId || outer?.instanceId || "").trim();
    const instanceName = String(payload.instanceName || "").trim();
    const instanceToken = String(payload.instanceToken || "").trim();
    const data = payload.data || {};

    const matchesInstance = (inst: InstanceDTO) =>
      Boolean(
        (instanceId && inst.id === instanceId) ||
          (instanceName && inst.name === instanceName) ||
          (instanceToken && inst.apikey === instanceToken)
      );

    if (eventName === "Connected" || eventName === "PairSuccess" || eventName === "QRSuccess") {
      updateSharedInstances((prev) =>
        prev.map((inst) =>
          matchesInstance(inst)
            ? {
                ...inst,
                connected: true,
                status: "open",
                qrcode: undefined,
                disconnectReason: "",
                owner: data.jid ? String(data.jid) : inst.owner,
                profileName: data.pushName ? String(data.pushName) : inst.profileName,
              }
            : inst
        )
      );
      void refreshSharedInstancesSilently();
    } else if (
      eventName === "Disconnected" ||
      eventName === "LoggedOut" ||
      eventName === "ConnectFailure" ||
      eventName === "QRTimeout" ||
      eventName === "TemporaryBan"
    ) {
      updateSharedInstances((prev) =>
        prev.map((inst) =>
          matchesInstance(inst)
            ? {
                ...inst,
                connected: false,
                status: "close",
                qrcode: undefined,
                disconnectReason: data.reason ? String(data.reason) : eventName,
              }
            : inst
        )
      );
      void refreshSharedInstancesSilently();
    } else if (eventName === "QRCode") {
      const qr = data.qrcode ? String(data.qrcode) : "";
      const code = data.code ? String(data.code) : undefined;
      updateSharedInstances((prev) =>
        prev.map((inst) =>
          matchesInstance(inst)
            ? {
                ...inst,
                connected: false,
                status: "connecting",
                qrcode: qr ? { base64: qr, code } : inst.qrcode,
              }
            : inst
        )
      );
    } else if (eventName === "ProfileUpdated") {
      updateSharedInstances((prev) =>
        prev.map((inst) =>
          matchesInstance(inst)
            ? {
                ...inst,
                connected: true,
                status: "open",
                owner: data.jid ? String(data.jid) : inst.owner,
                profileName: data.profileName ? String(data.profileName) : inst.profileName,
                profilePicUrl: data.profilePicUrl ? String(data.profilePicUrl) : inst.profilePicUrl,
              }
            : inst
        )
      );
      void refreshSharedInstancesSilently();
    }
  } catch {
    // ignore malformed ws payload
  }
}

export function useInstances(pollInterval = 5000) {
  const [, forceRender] = useState(0);

  useEffect(() => {
    const listener = () => forceRender((n) => n + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const fetchInstances = useCallback(async (silent = false) => {
    if (!silent && sharedInstances.length === 0) {
      sharedLoading = true;
      notifyListeners();
    }
    try {
      if (!inFlightPromise) {
        inFlightPromise = instancesService.getAll().finally(() => {
          inFlightPromise = null;
        });
      }
      const data = await inFlightPromise;
      sharedInstances = data;
      sharedError = null;
    } catch (err: any) {
      sharedError = err?.response?.data?.message || err?.message || "Erro ao carregar instâncias";
    } finally {
      sharedLoading = false;
      notifyListeners();
    }
  }, []);

  useEffect(() => {
    fetchInstances(sharedInstances.length > 0);
    if (pollInterval > 0) {
      const timer = setInterval(() => {
        fetchInstances(true);
      }, pollInterval);
      return () => clearInterval(timer);
    }
  }, [fetchInstances, pollInterval]);

  const createInstance = async (payload: CreateInstancePayload) => {
    const res = await instancesService.create(payload);
    await fetchInstances(true);
    return res;
  };

  const connectInstance = async (token: string, options?: ConnectInstanceOptions) => {
    updateSharedInstances((prev) =>
      prev.map((inst) =>
        inst.apikey === token ? { ...inst, status: "connecting", connected: false } : inst
      )
    );
    try {
      const res = await instancesService.connect(token, options);
      await fetchInstances(true);
      return res;
    } catch (e) {
      await fetchInstances(true);
      throw e;
    }
  };

  const disconnectInstance = async (token: string) => {
    updateSharedInstances((prev) =>
      prev.map((inst) =>
        inst.apikey === token ? { ...inst, status: "close", connected: false } : inst
      )
    );
    try {
      await instancesService.disconnect(token);
      await fetchInstances(true);
    } catch (e) {
      await fetchInstances(true);
      throw e;
    }
  };

  const logoutInstance = async (token: string) => {
    updateSharedInstances((prev) =>
      prev.map((inst) =>
        inst.apikey === token ? { ...inst, status: "close", connected: false } : inst
      )
    );
    try {
      await instancesService.logout(token);
      await fetchInstances(true);
    } catch (e) {
      await fetchInstances(true);
      throw e;
    }
  };

  const reconnectInstance = async (token: string) => {
    updateSharedInstances((prev) =>
      prev.map((inst) =>
        inst.apikey === token ? { ...inst, status: "connecting", connected: false } : inst
      )
    );
    try {
      await instancesService.reconnect(token);
      await fetchInstances(true);
    } catch (e) {
      await fetchInstances(true);
      throw e;
    }
  };

  const forceReconnectInstance = async (instanceId: string) => {
    updateSharedInstances((prev) =>
      prev.map((inst) =>
        inst.id === instanceId ? { ...inst, status: "connecting", connected: false } : inst
      )
    );
    try {
      await instancesService.forceReconnect(instanceId);
      await fetchInstances(true);
    } catch (e) {
      await fetchInstances(true);
      throw e;
    }
  };

  const deleteInstance = async (instanceId: string) => {
    await instancesService.delete(instanceId);
    await fetchInstances(true);
  };

  const getQrCode = async (token: string) => {
    return await instancesService.getQr(token);
  };

  return {
    instances: sharedInstances,
    loading: sharedLoading,
    error: sharedError,
    refresh: fetchInstances,
    fetchInstances,
    createInstance,
    connectInstance,
    disconnectInstance,
    logoutInstance,
    reconnectInstance,
    forceReconnectInstance,
    deleteInstance,
    getQrCode,
  };
}
