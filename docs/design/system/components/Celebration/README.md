# Celebration

Celebration plays only when money is done: a Slip verified (paid), a Settlement completed, a Trip closed.

## Parts
- `tp-tick`: a `sun` disc whose tick draws itself (`.draw`: pop 0.5s, then the stroke 0.42s).
- `tp-stamp`: a tilted square stamp in the display face that slams in.
- Confetti: canvas pieces in the four primaries, cut as discs, squares and half-rounds (never only one shape), falling for 2.4s.
- On Trip closed: the party sticker on the cobalt hero.

## Rules
Play once per event, never on revisits. Under `prefers-reduced-motion` show the end state with no motion.
