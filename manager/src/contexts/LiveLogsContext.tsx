import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { applyRealtimeWsEvent } from "@/hooks/useInstances";
import type { InstanceDTO } from "@/types/InstanceDTO";

export interface LiveLogsContextType {
  isOpen: boolean;
  isMinimized: boolean;
  activeInstance: InstanceDTO | null;
  isStreaming: boolean;
  wsConnected: boolean;
  lastWsEventAt: number;
  openLogs: (instance?: InstanceDTO | null) => void;
  closeLogs: () => void;
  toggleMinimize: () => void;
  setMinimized: (minimized: boolean) => void;
  toggleStreaming: () => void;
  setStreaming: (streaming: boolean) => void;
  setActiveInstance: (instance: InstanceDTO | null) => void;
}

const LiveLogsContext = createContext<LiveLogsContextType | undefined>(undefined);

function resolveWsUrl(): string | null {
  if (typeof window === "undefined") return null;
  const authData = localStorage.getItem("evolution-auth");
  if (!authData) return null;
  try {
    const parsed = JSON.parse(authData);
    const state = parsed.state || parsed;
    const apiKey = String(state.apiKey || "").trim();
    if (!apiKey) return null;

    const rawUrl = String(state.apiUrl || window.location.origin)
      .replace(/\/manager(?:\/.*)?$/, "")
      .replace(/\/+$/, "");

    const wsBase = rawUrl.replace(/^http:\/\//i, "ws://").replace(/^https:\/\//i, "wss://");
    return `${wsBase}/ws?token=${encodeURIComponent(apiKey)}`;
  } catch {
    return null;
  }
}

export function LiveLogsProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [activeInstance, setActiveInstance] = useState<InstanceDTO | null>(null);
  const [isStreaming, setIsStreaming] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastWsEventAt, setLastWsEventAt] = useState(0);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let unmounted = false;

    const connectWs = () => {
      if (unmounted) return;
      const wsUrl = resolveWsUrl();
      if (!wsUrl) {
        reconnectTimer = setTimeout(connectWs, 2500);
        return;
      }

      try {
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
          if (!unmounted) {
            setWsConnected(true);
          }
        };

        ws.onmessage = (event) => {
          if (unmounted) return;
          applyRealtimeWsEvent(event.data);
          setLastWsEventAt(Date.now());
        };

        ws.onerror = () => {
          // handled by onclose
        };

        ws.onclose = () => {
          if (!unmounted) {
            setWsConnected(false);
            reconnectTimer = setTimeout(connectWs, 3000);
          }
        };
      } catch {
        if (!unmounted) {
          setWsConnected(false);
          reconnectTimer = setTimeout(connectWs, 3000);
        }
      }
    };

    connectWs();

    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, []);

  const openLogs = useCallback((instance?: InstanceDTO | null) => {
    if (instance !== undefined) {
      setActiveInstance(instance);
    }
    setIsOpen(true);
    setIsMinimized(false);
    setIsStreaming(true);
  }, []);

  const closeLogs = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleMinimize = useCallback(() => {
    setIsMinimized((prev) => !prev);
  }, []);

  const setMinimized = useCallback((minimized: boolean) => {
    setIsMinimized(minimized);
  }, []);

  const toggleStreaming = useCallback(() => {
    setIsStreaming((prev) => !prev);
  }, []);

  const setStreaming = useCallback((streaming: boolean) => {
    setIsStreaming(streaming);
  }, []);

  return (
    <LiveLogsContext.Provider
      value={{
        isOpen,
        isMinimized,
        activeInstance,
        isStreaming,
        wsConnected,
        lastWsEventAt,
        openLogs,
        closeLogs,
        toggleMinimize,
        setMinimized,
        toggleStreaming,
        setStreaming,
        setActiveInstance,
      }}
    >
      {children}
    </LiveLogsContext.Provider>
  );
}

export function useLiveLogs() {
  const context = useContext(LiveLogsContext);
  if (!context) {
    throw new Error("useLiveLogs must be used within a LiveLogsProvider");
  }
  return context;
}
