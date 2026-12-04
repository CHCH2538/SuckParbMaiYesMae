import { List, ListRow, Section } from "@/components/tp";
import { formatThaiDate } from "@/domain/thai-date";
import { getStrings } from "@/strings";
import type { ItineraryItem } from "./types";

export type ItineraryNextProps = {
  /** Up to 3, chosen by the server. Empty shows "ยังไม่มีแผนเที่ยว". */
  items: ItineraryItem[];
  /** The full Itinerary. Without it there is no "ดูทั้งหมด". */
  href?: string;
};

/** The next few Itinerary items: day ("วันนี้" or "3 เม.ย."), time, title and note. */
export function ItineraryNext({ items, href }: ItineraryNextProps) {
  const t = getStrings().tripHome.itinerary;
  return (
    <Section title={t.title} link={href ? { href, label: t.all } : undefined}>
      {items.length === 0 ? (
        <p className="m-0 mt-3 text-[15px] leading-[1.5] text-ink-muted">{t.empty}</p>
      ) : (
        <List>
          {items.slice(0, 3).map((item) => (
            <ListRow
              key={item.itemId}
              lead={
                <span className="grid w-16 shrink-0 border-r-2 border-ink pr-2 text-left">
                  <span className="text-[13px] leading-[1.3] font-semibold">
                    {item.isToday ? t.today : formatThaiDate(item.date)}
                  </span>
                  {item.time ? <span className="font-display text-[15px] leading-[1.3] font-bold tabular-nums">{item.time}</span> : null}
                </span>
              }
              title={<span className="[overflow-wrap:anywhere]">{item.title}</span>}
              sub={item.note ? <span className="line-clamp-1 [overflow-wrap:anywhere]">{item.note}</span> : undefined}
            />
          ))}
        </List>
      )}
    </Section>
  );
}
