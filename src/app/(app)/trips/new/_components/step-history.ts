"use client";

import { useEffect, useId, useRef } from "react";

/** Where a form's step lives in history.state: one entry per form instance, keyed by its useId. */
const KEY = "tpSteps";

type StepState = { [KEY]?: Record<string, number> };

function stepIn(state: unknown, id: string): number {
  return (state as StepState | null)?.[KEY]?.[id] ?? 0;
}

function withStep(id: string, step: number): StepState {
  const current = (window.history.state ?? {}) as StepState & Record<string, unknown>;
  return { ...current, [KEY]: { ...current[KEY], [id]: step } };
}

/** Back `by` entries through history; the form's `onStep` follows through popstate. */
export function stepsBack(by = 1) {
  if (by > 0) window.history.go(-by);
}

/**
 * Puts a multi-step form's steps in the browser history, so the phone's or browser's back button
 * goes back one step instead of leaving the form. The URL does not change: a reload starts the form
 * again from step 1, with nothing half-filled pretending to be saved.
 *
 * `forward` moves on and adds a history entry. `back` goes back through history; every step change
 * caused by history (the system back, or `back`) arrives through `onStep`, so the top bar's back and
 * the system back behave the same.
 */
export function useStepHistory(onStep: (step: number) => void) {
  const id = useId();
  const onStepRef = useRef(onStep);
  useEffect(() => {
    onStepRef.current = onStep;
  });

  useEffect(() => {
    // This entry is step 1 (index 0), whatever an earlier visit left in it.
    window.history.replaceState(withStep(id, 0), "");
    const onPop = (event: PopStateEvent) => onStepRef.current(stepIn(event.state, id));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [id]);

  return {
    forward(step: number) {
      window.history.pushState(withStep(id, step), "");
    },
    /** Back `by` steps (1 by default) through history; `onStep` follows. */
    back: stepsBack,
  };
}
