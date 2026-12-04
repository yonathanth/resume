"use client";

import { useEffect, useRef } from "react";
import { deleteCvDocument } from "@/lib/api";

// The create/tailor/enhance flows persist a real CVDocument mid-flow (so the
// AI's analyze → refine steps have something to update), but that document
// should never outlive an abandoned session — a resume only "exists" once the
// user actually finishes the flow and opens it in Studio. This hook deletes
// the in-progress document if: (a) a later step in the same session creates
// a new document that supersedes it (e.g. re-analyzing after going back), or
// (b) the modal is closed before the flow completes. Call `markCompleted()`
// right before the final `onComplete(...)` call in each modal's finish
// handler so a successfully finished resume is never touched.
// Deleting on unmount waits a tick: React's Strict Mode (development) unmounts
// and remounts every component once on mount, and a flow restored with its resume
// (a refresh, or back from checkout) must not lose it to that rehearsal. A
// remount of the same flow cancels the pending delete; a real unmount lets it run.
const pendingDeletes = new Map<string, ReturnType<typeof setTimeout>>();

function deleteSoon(id: string) {
  clearTimeout(pendingDeletes.get(id));
  pendingDeletes.set(
    id,
    setTimeout(() => {
      pendingDeletes.delete(id);
      deleteCvDocument(id).catch(() => {});
    }, 0)
  );
}

function keep(id: string | null) {
  if (!id) return;
  clearTimeout(pendingDeletes.get(id));
  pendingDeletes.delete(id);
}

export function useDraftCvLifecycle(isOpen: boolean, cvDocumentId: string | null) {
  const prevIdRef = useRef<string | null>(null);
  const completedRef = useRef(false);
  const wasOpenRef = useRef(isOpen);

  // A new document superseded an uncommitted one from earlier in this same
  // session — clean up the orphan it left behind.
  useEffect(() => {
    const prevId = prevIdRef.current;
    if (prevId && prevId !== cvDocumentId && !completedRef.current) {
      deleteCvDocument(prevId).catch(() => {});
    }
    prevIdRef.current = cvDocumentId;
  }, [cvDocumentId]);

  // The modal was closed before the flow completed — clean up whatever
  // in-progress document exists, then reset for the next time it opens.
  useEffect(() => {
    if (wasOpenRef.current && !isOpen) {
      if (prevIdRef.current && !completedRef.current) {
        deleteCvDocument(prevIdRef.current).catch(() => {});
      }
      prevIdRef.current = null;
      completedRef.current = false;
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  // The modal's whole component tree was unmounted outright (e.g. the user
  // navigated to a different page mid-flow) rather than closed via its own
  // close button — the `isOpen` effect above never runs in that case, so
  // this is the last chance to clean up an abandoned document.
  useEffect(() => {
    // Mounted again straight after an unmount (Strict Mode): it isn't abandoned after all.
    keep(prevIdRef.current);
    return () => {
      if (prevIdRef.current && !completedRef.current) deleteSoon(prevIdRef.current);
    };
  }, []);

  const markCompleted = () => {
    completedRef.current = true;
  };

  return { markCompleted };
}
