import { getStrings } from "@/strings";
import { LiffEndpointEntry } from "./liff-endpoint-entry";

// SUC-42: the LIFF endpoint, `/?liff.state=<path>` inside LINE, which the proxy serves from here in
// place of `/` (src/server/liff-endpoint.ts). It shows no data, reads no session and sets no cookie:
// it only starts LIFF and goes on to the path, in well under a second.
export default function LiffEndpointPage() {
  return (
    <main className="flex flex-1 flex-col">
      <p role="status" className="sr-only">
        {getStrings().errors.loading}
      </p>
      <LiffEndpointEntry />
    </main>
  );
}
