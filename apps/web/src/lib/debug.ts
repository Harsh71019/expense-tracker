type Namespace = "api" | "query" | "offline" | "form";

function checkDebugEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem("treasury-ops:debug") === "1";
  } catch {
    return false;
  }
}

const isDebugEnabled = checkDebugEnabled();

function createLogger(namespace: Namespace): (...args: unknown[]) => void {
  if (!isDebugEnabled) {
    return () => {};
  }

  return (...args: unknown[]) => {
    // eslint-disable-next-line no-console -- this is the sanctioned debug-logging path (LOGGING-FRONTEND.md §5)
    console.debug(`[${namespace}]`, ...args);
  };
}

export const debug: Record<Namespace, (...args: unknown[]) => void> = {
  api: createLogger("api"),
  query: createLogger("query"),
  offline: createLogger("offline"),
  form: createLogger("form")
};
