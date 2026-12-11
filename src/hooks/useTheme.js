import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "portfolio-theme";
const AMOLED = "amoled";

function readStoredTheme() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === AMOLED ? AMOLED : "default";
  } catch (e) {
    return "default";
  }
}

/**
 * Persists the chosen theme and mirrors it on <html data-theme="...">.
 * @returns {{ isAmoled: boolean, toggleTheme: () => void }}
 */
function useTheme() {
  const [theme, setTheme] = useState(readStoredTheme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === AMOLED) {
      root.setAttribute("data-theme", AMOLED);
    } else {
      root.removeAttribute("data-theme");
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      /* storage unavailable: theme still applies for this visit */
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === AMOLED ? "#000000" : "#0c0513");
  }, [theme]);

  const toggleTheme = useCallback(
    () => setTheme((t) => (t === AMOLED ? "default" : AMOLED)),
    []
  );

  return { isAmoled: theme === AMOLED, toggleTheme };
}

export default useTheme;
