# Glass

Liquid glass: a clear, round lens over bold colour or type. Used for the trip switcher, tab bar, toast and pay dock, and as background lenses on the website.

## Rules
- Always round (`radius-full`): discs and pills, never squares or triangles.
- Only over something worth bending: big type, discs, the Trip colour. Over a flat field it disappears.
- `tp-glass` gives a light blur, a bright two-corner rim and `shadow-glass`. In Chromium, pages add the clear-lens SVG filter (`backdrop-filter:url(#lens)`, an feDisplacementMap from a rounded-rect SDF) for real refraction; other browsers keep the blur.
- Never put long text on glass; one short label at most.
