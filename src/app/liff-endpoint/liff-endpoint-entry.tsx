"use client";

import { useEffect } from "react";
import { startLiffOnEndpoint } from "@/lib/liff";

/** Starts LIFF on the endpoint once the page is in the browser, then the page goes on (SUC-42). */
export function LiffEndpointEntry() {
  useEffect(() => {
    void startLiffOnEndpoint();
  }, []);
  return null;
}
