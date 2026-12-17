"use client";
import { useEffect, useRef } from "react";

/**
 * Serverless-friendly live updates: short polling instead of a permanent socket.
 * 4 s while the conversation is active, 20 s after two quiet minutes, nothing in a hidden tab.
 */
export function usePoll(fn: () => Promise<void>, activity: unknown, fast = 4000) {
  const latest = useRef(fn);
  const active = useRef(0);
  useEffect(() => { latest.current = fn; });
  useEffect(() => { active.current = Date.now(); }, [activity]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>, stopped = false;
    const loop = async () => {
      if (document.visibilityState === "visible") await latest.current();
      if (!stopped) timer = setTimeout(loop, Date.now() - active.current < 120_000 ? fast : 20_000);
    };
    const wake = () => { if (document.visibilityState === "visible") { active.current = Date.now(); clearTimeout(timer); loop(); } };
    timer = setTimeout(loop, fast);
    document.addEventListener("visibilitychange", wake);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, [fast]);
}
