/**
 * Evolution GO Design System - Central Design Tokens & Icon Dictionary
 * Theme: Default Dark (sleek, high-contrast, professional)
 */
import {
  Smartphone,
  LayoutDashboard,
  Terminal,
  BookOpen,
  Send,
  Plus,
  Power,
  Trash2,
  Settings,
  QrCode,
  ExternalLink,
  RefreshCw,
  Search,
  Server,
  Activity,
  Cpu,
  Database,
  Clock,
  Globe,
  Key,
  LogOut,
  Sun,
  Moon,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Percent,
} from "lucide-react";

export const SystemIcons = {
  // Navigation & Core Sections
  dashboard: LayoutDashboard,
  instances: Smartphone,
  apiTester: Terminal,
  documentation: BookOpen,

  // Actions
  create: Plus,
  sendTest: Send,
  connect: QrCode,
  disconnect: Power,
  settings: Settings,
  delete: Trash2,
  refresh: RefreshCw,
  search: Search,
  externalLink: ExternalLink,
  logout: LogOut,

  // System & Telemetry Metrics
  server: Server,
  latency: Activity,
  database: Database,
  version: Cpu,
  uptime: Clock,
  apiUrl: Globe,
  apiKey: Key,
  percent: Percent,
  warning: AlertTriangle,
  success: CheckCircle2,
  danger: XCircle,

  // Theme
  themeLight: Sun,
  themeDark: Moon,
} as const;

export const SystemColors = {
  brand: {
    primary: "#1C87C1",
    primaryHover: "#1570a3",
    glow: "rgba(28, 135, 193, 0.25)",
    soft: "rgba(28, 135, 193, 0.12)",
    softHover: "rgba(28, 135, 193, 0.2)",
    border: "rgba(28, 135, 193, 0.35)",
  },
  surfaces: {
    surface1: "#2a2a2a", // fundo da página
    surface2: "#1f1f1f", // cards, sidebar, modais
    surface3: "#2a2a2a", // hover rows, dropdowns
    surfaceDeep: "#111111", // inputs profundos
    surfaceSoft: "rgba(255, 255, 255, 0.05)",
    surfaceSoft2: "rgba(255, 255, 255, 0.03)",
    border: "rgba(255, 255, 255, 0.1)",
    borderSoft: "rgba(255, 255, 255, 0.08)",
  },
  status: {
    connected: {
      dot: "#22c55e",
      text: "#4ade80",
      bg: "rgba(34, 197, 94, 0.15)",
      border: "rgba(34, 197, 94, 0.4)",
      label: "Conectado",
    },
    connecting: {
      dot: "#f59e0b",
      text: "#fbbf24",
      bg: "rgba(245, 158, 11, 0.15)",
      border: "rgba(245, 158, 11, 0.4)",
      label: "Conectando...",
    },
    disconnected: {
      dot: "#ef4444",
      text: "#f87171",
      bg: "rgba(239, 68, 68, 0.15)",
      border: "rgba(239, 68, 68, 0.4)",
      label: "Desconectado",
    },
  },
} as const;
