# ChatCard

LINE Flex messages from the Trip Puan bot (C1 to C7): invite, Collection started, reminder, Slip confirmed, needs your approval, Settlement started and progress, Trip closed.

## Consumer provides
`<div class="tp-chat tp-trip--<theme>">` with a head in the Trip's colours (trip name in `.tp-chat__k`, the news in `.tp-chat__t`), a body of key-value lines and one round `navy` button that opens the LIFF screen. Colours are fixed (LINE draws cards on white); when building the real Flex JSON, copy these values.
