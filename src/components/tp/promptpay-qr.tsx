import { cn } from "@/lib/utils";
import { Amount } from "./amount";

export type PromptPayQRProps = {
  /**
   * The QR as SVG markup, made by the server from the Money holder's PromptPay ID and the amount
   * (EMVCo payload). This component only frames it: it never generates QR data. It is shown through
   * an <img>, so markup in it cannot run.
   */
  svg: string;
  /** What the QR is, for screen readers: "QR พร้อมเพย์ ฿10,000 ให้แพร". */
  label: string;
  /** The receiver's name and masked ID: "แพร · 08x-xxx-4821". */
  to?: string;
  /** The amount baked into the QR, in integer satang. */
  satang?: number;
  className?: string;
};

/** The PromptPay QR, always on white with navy modules in both themes so bank apps can read it. */
export function PromptPayQR({ svg, label, to, satang, className }: PromptPayQRProps) {
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return (
    <div
      className={cn(
        "inline-grid justify-items-center gap-2.5 rounded-sm border-2 border-[#0A0F2C] bg-white p-4 text-[#0A0F2C]",
        className,
      )}
    >
      <span className="font-display text-[14px] leading-none font-extrabold tracking-[-0.01em]">PromptPay</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- an inline data URI; next/image adds nothing here */}
      <img src={src} alt={label} width={196} height={196} className="block size-[196px]" />
      {satang !== undefined ? <Amount satang={satang} size="md" /> : null}
      {to ? <span className="text-[13px] leading-[1.4] font-medium text-[#4A4F66]">{to}</span> : null}
    </div>
  );
}
