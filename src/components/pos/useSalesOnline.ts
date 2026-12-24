"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

// Sales are online only (design "Online only"). The POS counts as offline when the browser says so,
// or after a request that got no answer. It is back once the browser is online and the next quote
// succeeds (markQuoteOk), so a connection that drops quietly doesn't let a sale through.

const subscribe = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};
const browserSaysOnline = () => navigator.onLine;
// On the server (and while hydrating) assume online, so the first paint matches.
const serverSnapshot = () => true;

export function useSalesOnline(): {
  online: boolean;
  /** True when the browser itself reports a connection (the POS may still wait for a quote) */
  browserOnline: boolean;
  /** A request got no answer: pause sales until the next quote succeeds */
  markNoAnswer: () => void;
  /** A quote arrived: the server is reachable again */
  markQuoteOk: () => void;
} {
  const browserOnline = useSyncExternalStore(subscribe, browserSaysOnline, serverSnapshot);
  // Set by a request with no answer, or by the browser going offline; cleared by a good quote.
  const [waitingForQuote, setWaitingForQuote] = useState(false);

  useEffect(() => {
    const onOffline = () => setWaitingForQuote(true);
    window.addEventListener("offline", onOffline);
    return () => window.removeEventListener("offline", onOffline);
  }, []);

  const markNoAnswer = useCallback(() => setWaitingForQuote(true), []);
  const markQuoteOk = useCallback(() => {
    if (typeof navigator === "undefined" || navigator.onLine) setWaitingForQuote(false);
  }, []);

  return { online: browserOnline && !waitingForQuote, browserOnline, markNoAnswer, markQuoteOk };
}

export default useSalesOnline;
