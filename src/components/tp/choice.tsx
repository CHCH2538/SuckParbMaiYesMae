"use client";

import type { ReactNode } from "react";
import { Checkbox, RadioGroup } from "radix-ui";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export type ChoiceOption = {
  value: string;
  label: ReactNode;
  /** A second line (list layout). */
  sub?: ReactNode;
  /** An avatar or icon before the label (list layout). */
  lead?: ReactNode;
  disabled?: boolean;
};

type GroupLabel = { label: string; labelledBy?: undefined } | { label?: undefined; labelledBy: string };

type Layout = {
  /** grid: two per row (one of two; Members to include). list: one per row with a second line. */
  layout?: "grid" | "list";
  className?: string;
};

const groupClass = (layout: "grid" | "list") => cn("grid gap-2", layout === "grid" ? "grid-cols-2" : "grid-cols-1");

const choiceClass = cn(
  "group/choice flex min-h-[52px] w-full cursor-pointer items-center gap-2.5 border-2 border-ink bg-surface-raised px-3 py-2.5",
  "text-left text-[15px] leading-[1.3] font-semibold text-ink",
  "disabled:cursor-not-allowed disabled:opacity-45",
);

// The square tick box: empty outline, or sun-filled with a tick when chosen.
function CheckSquare() {
  return (
    <span
      aria-hidden="true"
      className="grid size-6 shrink-0 place-items-center border-2 border-current group-data-[state=checked]/choice:border-sun group-data-[state=checked]/choice:bg-sun group-data-[state=checked]/choice:text-on-sun"
    >
      <Icon icon={Check} size={16} strokeWidth={3} className="invisible group-data-[state=checked]/choice:visible" />
    </span>
  );
}

function OptionText({ option, layout }: { option: ChoiceOption; layout: "grid" | "list" }) {
  return (
    <span className="min-w-0 flex-1">
      {option.label}
      {layout === "list" && option.sub ? (
        <span className="block text-small opacity-85">{option.sub}</span>
      ) : null}
    </span>
  );
}

// segmented: short words in one row of round pills (a tone: สด, พาสเทล, เข้ม). Words never wrap.
const segmentClass = cn(
  "flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full border-2 border-ink bg-surface-raised px-1.5",
  "text-[14px] leading-none font-semibold whitespace-nowrap text-ink",
  "data-[state=checked]:bg-ink data-[state=checked]:text-surface disabled:cursor-not-allowed disabled:opacity-45",
);

export type RadioChoicesProps = GroupLabel &
  Omit<Layout, "layout"> & {
    /** grid: two per row. list: one per row with a second line. segmented: one row of round pills, label only. */
    layout?: "grid" | "list" | "segmented";
    options: ChoiceOption[];
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    name?: string;
    required?: boolean;
  };

/** Pick one. The chosen option fills with ink. Arrow keys move between options. */
export function RadioChoices({
  options,
  layout = "grid",
  label,
  labelledBy,
  className,
  ...root
}: RadioChoicesProps) {
  if (layout === "segmented") {
    return (
      <RadioGroup.Root
        aria-label={label}
        aria-labelledby={labelledBy}
        orientation="horizontal"
        className={cn("flex gap-1.5", className)}
        {...root}
      >
        {options.map((option) => (
          <RadioGroup.Item key={option.value} value={option.value} disabled={option.disabled} className={segmentClass}>
            {option.label}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    );
  }
  return (
    <RadioGroup.Root
      aria-label={label}
      aria-labelledby={labelledBy}
      className={cn(groupClass(layout), className)}
      {...root}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className={cn(choiceClass, "data-[state=checked]:bg-ink data-[state=checked]:text-surface")}
        >
          {layout === "list" ? option.lead : <CheckSquare />}
          <OptionText option={option} layout={layout} />
          {layout === "list" ? <CheckSquare /> : null}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}

export type CheckChoicesProps = GroupLabel &
  Layout & {
    options: ChoiceOption[];
    value: string[];
    onValueChange: (value: string[]) => void;
    /** The ID of the help or error text for every box; `invalid` marks them for an error. */
    describedBy?: string;
    invalid?: boolean;
  };

/** Pick any (Members to split with). Ticked options keep the surface and fill the square with sun. */
export function CheckChoices({ options, value, onValueChange, layout = "grid", label, labelledBy, className, describedBy, invalid }: CheckChoicesProps) {
  const toggle = (key: string, checked: boolean) =>
    onValueChange(checked ? [...value, key] : value.filter((v) => v !== key));
  return (
    <div role="group" aria-label={label} aria-labelledby={labelledBy} className={cn(groupClass(layout), className)}>
      {options.map((option) => (
        <Checkbox.Root
          key={option.value}
          checked={value.includes(option.value)}
          onCheckedChange={(checked) => toggle(option.value, checked === true)}
          disabled={option.disabled}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={choiceClass}
        >
          {layout === "list" ? option.lead : <CheckSquare />}
          <OptionText option={option} layout={layout} />
          {layout === "list" ? <CheckSquare /> : null}
        </Checkbox.Root>
      ))}
    </div>
  );
}
