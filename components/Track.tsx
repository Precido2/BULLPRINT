"use client";
import { useEffect } from "react";
import { useGame } from "./GameProvider";
import type { EventKind } from "@/lib/game-defs";

/** Invisible: records one engagement event when the page mounts. */
export default function Track({ kind, refId }: { kind: EventKind; refId: string }) {
  const { track } = useGame();
  useEffect(() => { track(kind, refId); }, [track, kind, refId]);
  return null;
}
