"use client";

import { useId, useState } from "react";
import { Dices } from "lucide-react";
import { Button, RadioChoices, tripStyle, type TripThemeProp } from "@/components/tp";
import { TONES, TRIP_THEMES, type Tone } from "@/domain/trip-theme";
import { cn } from "@/lib/utils";
import type { TripLook } from "@/server/data/trips";
import { format, getStrings } from "@/strings";
import { arrowTo } from "./arrow-keys";
import { themeKey } from "./look-draft";

type Theme = TripLook["theme"];
type Mix = Extract<Theme, { kind: "mix" }>;

const TONE_IDS = Object.keys(TONES) as Tone[];

// The hue slider's track: the mixer's whole colour wheel at สด.
const hueTrack =
  "bg-[linear-gradient(90deg,hsl(0_90%_55%),hsl(60_90%_55%),hsl(120_90%_45%),hsl(180_90%_45%),hsl(240_90%_60%),hsl(300_90%_55%),hsl(360_90%_55%))]";
const thumb =
  "[&::-webkit-slider-thumb]:size-[30px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-3 [&::-webkit-slider-thumb]:border-ink [&::-webkit-slider-thumb]:bg-surface-raised [&::-moz-range-thumb]:size-[26px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-3 [&::-moz-range-thumb]:border-ink [&::-moz-range-thumb]:bg-surface-raised";

/** A square in a Trip colour: the field, a disc cut by the corner and "Aa" in the code colour. */
function Swatch({ theme, chosen }: { theme: TripThemeProp; chosen: boolean }) {
  return (
    <span
      aria-hidden="true"
      style={tripStyle(theme)}
      className={cn(
        "relative block aspect-square w-full overflow-hidden border-2 border-ink bg-trip transition-transform duration-160",
        chosen && "scale-90 outline-3 outline-offset-3 outline-ink",
      )}
    >
      <span className="absolute -top-3 -right-3 size-[30px] rounded-full bg-trip-accent" />
      <b className="absolute bottom-[-2px] left-1 font-display text-[19px] leading-none font-extrabold tracking-[-0.04em] text-trip-code">
        Aa
      </b>
    </span>
  );
}

export function ColourPicker({ theme, onChange, onShuffle }: { theme: Theme; onChange: (theme: Theme) => void; onShuffle: () => void }) {
  const t = getStrings();
  const labelId = useId();
  // The mixer keeps its last colour while a preset is chosen, so switching back finds it again.
  const [mix, setMix] = useState<Mix>(theme.kind === "mix" ? theme : { kind: "mix", hue: 200, tone: "sod" });
  const pickMix = (next: Mix) => {
    setMix(next);
    onChange(next);
  };
  const chosenIndex = theme.kind === "preset" ? TRIP_THEMES.findIndex((x) => x.id === theme.id) : -1;
  const name =
    theme.kind === "preset"
      ? t.tripThemes.themes[theme.id]
      : format(t.createTrip.look.mixSwatch, { tone: t.tripThemes.tones[theme.tone] });

  return (
    <div>
      <div className="mt-5 mb-2 flex items-center justify-between gap-3">
        <span id={labelId} className="text-label">
          {t.createTrip.look.colour} · <span className="font-bold">{name}</span>
        </span>
        <Button variant="accent" size="sm" icon={Dices} onClick={onShuffle}>
          {t.createTrip.look.shuffle}
        </Button>
      </div>
      <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-6 gap-2">
        {TRIP_THEMES.map((preset, i) => {
          const chosen = i === chosenIndex;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={chosen}
              aria-label={t.tripThemes.themes[preset.id]}
              tabIndex={chosen || (chosenIndex < 0 && i === 0) ? 0 : -1}
              onClick={() => onChange({ kind: "preset", id: preset.id })}
              onKeyDown={(e) => {
                const next = arrowTo(e);
                if (next !== null) onChange({ kind: "preset", id: TRIP_THEMES[next]!.id });
              }}
              className="cursor-pointer border-0 bg-transparent p-0"
            >
              <Swatch theme={preset.id} chosen={chosen} />
            </button>
          );
        })}
      </div>

      <div role="group" aria-label={t.createTrip.look.mix} className="mt-3.5 grid grid-cols-[52px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-t border-line pt-3.5">
        <button
          type="button"
          aria-pressed={theme.kind === "mix"}
          aria-label={format(t.createTrip.look.mixSwatch, { tone: t.tripThemes.tones[mix.tone] })}
          onClick={() => pickMix(mix)}
          className="row-span-2 cursor-pointer border-0 bg-transparent p-0"
        >
          <Swatch theme={themeKey(mix)} chosen={theme.kind === "mix"} />
        </button>
        <span className="text-small font-bold text-ink">{t.createTrip.look.mix}</span>
        <div className="grid gap-2">
          <input
            type="range"
            min={0}
            max={359}
            value={mix.hue}
            aria-label={t.createTrip.look.hue}
            onChange={(e) => pickMix({ ...mix, hue: Number(e.target.value) })}
            className={cn(
              "h-7 w-full cursor-pointer appearance-none border-2 border-ink focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-focus",
              hueTrack,
              thumb,
            )}
          />
          <RadioChoices
            label={t.createTrip.look.tone}
            className="grid-cols-3"
            value={theme.kind === "mix" ? mix.tone : ""}
            onValueChange={(tone) => pickMix({ ...mix, tone: tone as Tone })}
            options={TONE_IDS.map((id) => ({ value: id, label: t.tripThemes.tones[id] }))}
          />
        </div>
      </div>
    </div>
  );
}
