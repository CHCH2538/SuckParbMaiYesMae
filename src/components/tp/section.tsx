import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type SectionProps = Omit<ComponentProps<"section">, "title"> & {
  title: ReactNode;
  /** Heading level. h2 under a screen's h1. */
  as?: "h2" | "h3";
  /** A link at the end of the head ("ดูทั้งหมด"). */
  link?: { href: string; label: string };
  /** Or any other end-of-head content (meta text, a ghost button). */
  aside?: ReactNode;
};

/** Groups content with a 2px ink rule on top: Bauhaus rules, not rounded cards. */
export function Section({ title, as: Heading = "h2", link, aside, className, children, ...props }: SectionProps) {
  return (
    <section className={cn("mt-space-5 border-t-2 border-ink pt-3", className)} {...props}>
      <div className="flex items-center justify-between gap-3">
        <Heading className="m-0 text-[17px] leading-[1.35] font-bold">{title}</Heading>
        {link ? (
          <Link
            href={link.href}
            className="inline-flex min-h-11 min-w-11 items-center justify-end text-[14px] leading-[1.2] font-semibold whitespace-nowrap underline decoration-2 underline-offset-4"
          >
            {link.label}
          </Link>
        ) : (
          aside
        )}
      </div>
      {children}
    </section>
  );
}
