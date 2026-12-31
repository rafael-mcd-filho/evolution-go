import { useState, useEffect, useCallback } from "react";

type ThemeMode = "light" | "dark";

function getInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  const saved =
    localStorage.getItem("painel-theme") ||
    localStorage.getItem("evolution-theme");
  if (saved === "light" || saved === "dark") return saved;
  return "dark";
}

let sharedTheme: ThemeMode = getInitialTheme();
const listeners = new Set<(theme: ThemeMode) => void>();

function applyThemeToDOM(nextTheme: ThemeMode) {
  if (typeof window === "undefined") return;
  const root = window.document.documentElement;
  if (nextTheme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  localStorage.setItem("painel-theme", nextTheme);
  localStorage.setItem("evolution-theme", nextTheme);
}

// Apply immediately on module load
applyThemeToDOM(sharedTheme);

function setGlobalTheme(nextTheme: ThemeMode) {
  sharedTheme = nextTheme;
  applyThemeToDOM(nextTheme);
  listeners.forEach((listener) => listener(nextTheme));
}

export function useDarkMode() {
  const [theme, setThemeState] = useState<ThemeMode>(sharedTheme);

  useEffect(() => {
    const handleUpdate = (nextTheme: ThemeMode) => {
      setThemeState(nextTheme);
    };
    listeners.add(handleUpdate);
    // Sync in case it changed before mount
    applyThemeToDOM(sharedTheme);
    return () => {
      listeners.delete(handleUpdate);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = sharedTheme === "dark" ? "light" : "dark";
    setGlobalTheme(next);
  }, []);

  return { theme, toggleTheme };
}
