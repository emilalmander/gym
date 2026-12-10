"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { saveSets, deleteSet } from "@/lib/actions/workout";
import { readQueue, settle, writeQueue } from "@/lib/set-queue";

/** "12 min" sedan passet startade. Uppdateras varje halvminut. */
export function Elapsed({ since }: { since: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);
  if (now === null) return null;
  const min = Math.max(0, Math.floor((now - new Date(since).getTime()) / 60_000));
  return <>{min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`}</>;
}

/** Skickar set som ligger kvar i telefonen, även när man är på en annan sida. */
async function flushQueue(workoutId: string) {
  const q = readQueue(localStorage, workoutId);
  if (!q.length) return;
  try {
    const done = new Set<string>();
    const saves = q.flatMap((o) => (o.op === "save" ? [o.set] : []));
    if (saves.length) {
      const res = await saveSets(saves);
      res.saved.forEach((id) => done.add(id));
    }
    for (const o of q) if (o.op === "delete" && (await deleteSet(o.id)).ok) done.add(o.id);
    writeQueue(localStorage, workoutId, settle(readQueue(localStorage, workoutId), done));
  } catch {
    /* Inget nät: försöker igen senare. */
  }
}

/**
 * Liten rad ovanför menyn när ett pass pågår. Man kan använda resten av
 * appen under passet och komma tillbaka med ett tryck.
 */
export function ActiveWorkoutBar({ workout }: { workout: { id: string; md_label: string; started_at: string } | null }) {
  const pathname = usePathname();
  useEffect(() => {
    if (!workout) return;
    void flushQueue(workout.id);
    const onOnline = () => void flushQueue(workout.id);
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [workout]);

  if (!workout || pathname.startsWith("/pass") || pathname === "/hem") return null;
  return (
    <Link
      href={`/pass/${workout.id}`}
      className="glass fixed bottom-[calc(env(safe-area-inset-bottom)+92px)] left-1/2 z-40 flex h-12 w-[min(560px,calc(100%-16px))] -translate-x-1/2 items-center gap-3 rounded-2xl border !border-red/50 px-4 text-sm"
    >
      <span className="relative flex h-2.5 w-2.5 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red opacity-70 motion-reduce:hidden" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red" />
      </span>
      <span className="font-semibold">Pass pågår</span>
      <span className="text-muted">
        {workout.md_label} · <Elapsed since={workout.started_at} />
      </span>
      <span className="ml-auto font-semibold text-red">Fortsätt ›</span>
    </Link>
  );
}
