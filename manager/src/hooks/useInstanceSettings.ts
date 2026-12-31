import { useState, useEffect, useCallback } from "react";
import { instancesService } from "@/services/instancesService";
import type { InstanceDTO } from "@/types/InstanceDTO";

export const WEBHOOK_EVENTS = [
  "ALL",
  "MESSAGE",
  "READ_RECEIPT",
  "PRESENCE",
  "HISTORY_SYNC",
  "CHAT_PRESENCE",
  "CALL",
  "CONNECTION",
  "QRCODE",
  "LABEL",
  "CONTACT",
  "GROUP",
  "NEWSLETTER",
];

export function useInstanceSettings(instanceId: string | undefined, onDeleted?: () => void) {
  const [instance, setInstance] = useState<InstanceDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [savingAdvanced, setSavingAdvanced] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Webhook form state
  const [webhookUrl, setWebhookUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [rabbitmqEnable, setRabbitmqEnable] = useState("");
  const [websocketEnable, setWebsocketEnable] = useState("");
  const [natsEnable, setNatsEnable] = useState("");

  // Advanced settings state
  const [alwaysOnline, setAlwaysOnline] = useState(false);
  const [rejectCall, setRejectCall] = useState(false);
  const [msgRejectCall, setMsgRejectCall] = useState("");
  const [readMessages, setReadMessages] = useState(false);
  const [ignoreGroups, setIgnoreGroups] = useState(false);
  const [ignoreStatus, setIgnoreStatus] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (!instanceId) return;
    try {
      if (!silent) setLoading(true);
      const data = await instancesService.getInfo(instanceId);
      setInstance(data);

      // No modo silent (polling de 6s), atualiza apenas o status/metadados da instância
      // para não sobrescrever campos do formulário enquanto o usuário está editando.
      if (!silent) {
        setWebhookUrl(data.webhook || "");
        setRabbitmqEnable(data.rabbitmqEnable || "");
        setWebsocketEnable(data.websocketEnable || "");
        setNatsEnable(data.natsEnable || "");

        if (data.events) {
          const evts = data.events.split(",").map((e) => e.trim()).filter(Boolean);
          const nonAll = WEBHOOK_EVENTS.filter((e) => e !== "ALL");
          const hasAllIndividual = nonAll.length > 0 && nonAll.every((e) => evts.includes(e));
          if (evts.includes("ALL") || hasAllIndividual) {
            setSelectedEvents(["ALL"]);
          } else {
            setSelectedEvents(evts);
          }
        } else {
          setSelectedEvents([]);
        }

        setAlwaysOnline(Boolean(data.alwaysOnline));
        setRejectCall(Boolean(data.rejectCall));
        setMsgRejectCall(data.msgRejectCall || "");
        setReadMessages(Boolean(data.readMessages));
        setIgnoreGroups(Boolean(data.ignoreGroups));
        setIgnoreStatus(Boolean(data.ignoreStatus));
      }
    } catch (err: any) {
      if (!silent) {
        console.error("Erro ao carregar instância:", err);
        setFeedback("Erro ao carregar dados da instância.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [instanceId]);

  useEffect(() => {
    loadData(false);
    const interval = setInterval(() => {
      loadData(true);
    }, 6000);
    return () => clearInterval(interval);
  }, [loadData]);

  const handleEventToggle = (event: string) => {
    setSelectedEvents((prev) => {
      if (event === "ALL") {
        return prev.includes("ALL") ? [] : ["ALL"];
      }
      if (prev.includes("ALL")) {
        return [event];
      }
      return prev.includes(event)
        ? prev.filter((e) => e !== event)
        : [...prev, event];
    });
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instance) return;
    setSavingWebhook(true);
    setFeedback(null);
    try {
      await instancesService.updateWebhook(instance.apikey, {
        webhookUrl,
        subscribe: selectedEvents,
        rabbitmqEnable,
        websocketEnable,
        natsEnable,
      });
      setFeedback("Configurações de Webhook atualizadas com sucesso!");
      await loadData(false);
    } catch (err: any) {
      console.error("Erro ao salvar webhook:", err);
      setFeedback(err?.response?.data?.error || "Erro ao salvar webhook.");
    } finally {
      setSavingWebhook(false);
    }
  };

  const handleReconnect = async () => {
    if (!instance) return;
    setReconnecting(true);
    setFeedback(null);
    try {
      await instancesService.reconnect(instance.apikey);
      setFeedback("Comando de reconexão disparado com sucesso!");
      await loadData(true);
    } catch (err: any) {
      console.error("Erro ao reconectar:", err);
      setFeedback(err?.response?.data?.error || "Erro ao reconectar instância.");
    } finally {
      setReconnecting(false);
    }
  };

  const handleSaveAdvanced = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instance) return;
    setSavingAdvanced(true);
    setFeedback(null);
    try {
      await instancesService.updateAdvancedSettings(instance.id, instance.apikey, {
        alwaysOnline,
        rejectCall,
        msgRejectCall: msgRejectCall.trim(),
        readMessages,
        ignoreGroups,
        ignoreStatus,
      });
      setFeedback("Configurações de comportamento atualizadas com sucesso!");
      await loadData(false);
    } catch (err: any) {
      console.error("Erro ao salvar configurações avançadas:", err);
      setFeedback(err?.response?.data?.error || "Erro ao salvar configurações avançadas.");
    } finally {
      setSavingAdvanced(false);
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!instance) return false;
    setActionLoading(true);
    try {
      await instancesService.disconnect(instance.apikey);
      setFeedback("Instância desconectada com sucesso!");
      await loadData(false);
      return true;
    } catch (err: any) {
      console.error("Erro ao desconectar:", err);
      setFeedback("Erro ao desconectar instância.");
      return false;
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async (): Promise<void> => {
    if (!instance) return;
    setActionLoading(true);
    try {
      await instancesService.delete(instance.id);
      onDeleted?.();
    } catch (err: any) {
      console.error("Erro ao deletar:", err);
      setFeedback("Erro ao deletar instância.");
    } finally {
      setActionLoading(false);
    }
  };

  return {
    instance,
    loading,
    savingWebhook,
    savingAdvanced,
    reconnecting,
    actionLoading,
    feedback,
    setFeedback,
    webhookUrl,
    setWebhookUrl,
    selectedEvents,
    rabbitmqEnable,
    setRabbitmqEnable,
    websocketEnable,
    setWebsocketEnable,
    natsEnable,
    setNatsEnable,
    alwaysOnline,
    setAlwaysOnline,
    rejectCall,
    setRejectCall,
    msgRejectCall,
    setMsgRejectCall,
    readMessages,
    setReadMessages,
    ignoreGroups,
    setIgnoreGroups,
    ignoreStatus,
    setIgnoreStatus,
    loadData,
    handleEventToggle,
    handleSaveWebhook,
    handleReconnect,
    handleSaveAdvanced,
    handleConfirmDisconnect,
    handleConfirmDelete,
  };
}
