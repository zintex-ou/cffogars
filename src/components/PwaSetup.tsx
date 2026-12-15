"use client";
import { useEffect } from "react";

/** Registers the service worker (offline copy of visited pages, push notifications). */
export default function PwaSetup() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}
