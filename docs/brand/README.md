# Trip Puan (ทริปป่วน) brand guide

The owner chose this identity on 5 Dec 2026: **the friend with the pass**. One blob friend from the sign-in gang holds up a boarding pass. It grows out of what the app already has: the four primaries, the blob friends, the pass, hard shadows.

The design boards that led here: https://claude.ai/artifact/9i7L9hqm48TYnT7wx6vg3i

## Files

All in `docs/brand/assets/`.

| File | Use |
|---|---|
| `trip-puan-mark.svg` | The mark, on light backgrounds |
| `trip-puan-mark-on-dark.svg` | The mark, on navy (the ticket's shadow turns sun yellow) |
| `trip-puan-mark-animated.svg` | The mark with the blink built in (CSS inside the SVG) |
| `trip-puan-face.svg` | The friend's face alone, for 24 px and below |
| `trip-puan-wordmark.svg`, `-on-dark.svg` | The wordmark: ทริปป่วน over TRIP PUAN |
| `trip-puan-lockup.svg`, `-on-dark.svg` | Mark and wordmark together |
| `line-profile-640.png` | LINE Official Account profile picture (640 × 640) |
| `line-profile.svg` | Source of the profile picture |
| `line-cover-1920x960.png` | LINE Official Account cover image (2:1) |
| `line-cover.svg` | Source of the cover image |
| `app-icon.svg`, `app-icon-512.png`, `app-icon-192.png`, `apple-touch-icon.png` | App icon and favicon, ready but not wired into the app yet |

## The mark

- The friend is a tomato blob with white eyes, navy pupils looking right, one raised eyebrow and a smirk. The blob is the sign-in blob shape (`56% 44% 52% 48% / 48% 56% 44% 52%`).
- The pass is a paper ticket with a navy outline and a hard navy shadow, turned 5 degrees. On it: two text bars, three Members (cobalt, tomato, navy), a barcode and a sun corner.
- Two dark tomato hands hold the top edge of the pass, under the chin.
- At 24 px and below the pass is unreadable. Use `trip-puan-face.svg` there.
- The mark carries no place: no airport code, no city, no route. Keep it that way.

## The wordmark

- Thai: ทริปป่วน in Anuphan 700. Latin: TRIP PUAN in Unbounded 800, at 0.278 of the Thai size, letter-spaced 0.2 em, left-aligned under the Thai.
- The SVGs are outlines, so they need no font. Do not retype the wordmark in live text where the file can be used.
- Thai leads. The Latin line never appears alone as the logo.
- In the lockup the mark is 1.93 × the Thai type size tall, the gap is 0.41 ×, and the wordmark is centred on the mark's height.

## Colour

| Name | Hex | In the mark |
|---|---|---|
| cobalt | `#1F4BFF` | Field of the profile picture and app icon; one Member |
| tomato | `#FF5A3C` | The friend; one Member |
| dark tomato | `#C9361A` | The hands only |
| sun | `#FFD84D` | The ticket's corner; the ticket's shadow on navy |
| navy | `#0A0F2C` | Outline, shadow, pupils, eyebrow, smirk, wordmark on light |
| paper | `#F4EFE6` | The ticket; wordmark on navy |
| white | `#FFFFFF` | The eyes |

- All but dark tomato are the app's tokens in `src/app/globals.css`. Dark tomato exists only in the mark. It is not an app token.
- Backgrounds: use the light files on paper, white or sun. Use the `-on-dark` files on navy. On cobalt, use the profile picture or app icon artwork. Do not place the mark on tomato (the friend disappears) or on photos.
- The wordmark alone may sit on cobalt in its `-on-dark` (paper) version: 5.2:1 contrast. Do not use the navy wordmark on cobalt (3.1:1).

## Clear space and minimum size

- Clear space: one eye-width on every side. That is 1/6 of the mark's width. Nothing else enters it.
- Mark: at least 40 px tall. Below that, use the face.
- Face: at least 16 px.
- Wordmark: at least 40 px tall. Lockup: at least 56 px tall. Below these the Latin line is too small to read.

## Motion

- Blink: an eyelid in the face colour slides down over each eye in about 90 ms, the eye stays shut as a curved line for about 70 ms, then the lid lifts in about 160 ms. Once every 4.6 s. Move the lid with `transform` only; animating a clip stutters.
- The sign-in friends blink the same way. The shut-eye line is navy on the tomato, sun and cobalt friends and paper on the navy friend. Do not draw it in white.
- When money is done (a Slip is verified, a Settlement is done, a Trip is Closed) the friend may lift the ticket once. Do not loop it.
- Everything stops under `prefers-reduced-motion`. The eyes rest open.

## Do not

- Redraw, recolour, outline or add effects to the mark.
- Rotate, stretch or crop the mark. The profile picture's circle crop is the one exception.
- Put a destination on the ticket.
- Change the face. Other expressions belong to app moments, not the logo.
- Set the wordmark in another typeface, or separate the Latin line from the Thai.
- Use the mark as a Member's avatar. Members are blobatars generated from their names.

## LINE Official Account profile picture

File: `docs/brand/assets/line-profile-640.png` (640 × 640 px, PNG, 32 KB).

LINE's spec, checked on 5 Dec 2026:

- 640 × 640 px recommended; JPG, JPEG or PNG; 3 MB at most. Source: https://lineforbusiness.com/th/helpcenter/line-oa/manual/mediaspecification
- The picture can be changed once per hour. Source: https://lineforbusiness.com/th/helpcenter/line-oa
- LINE shows the picture in a circle. LINE's own pages do not state this, so the artwork keeps everything that matters inside the circle and only the plain cobalt corners are cut.

To upload (the account owner does this; nobody else changes LINE settings):

1. Open https://manager.line.biz and choose the ทริปป่วน account.
2. Go to ตั้งค่า (top right) > ตั้งค่าบัญชี > ตั้งค่าเบื้องต้น > รูปโปรไฟล์ > แก้ไข.
3. Choose `line-profile-640.png`. Keep the crop circle at full size, centred.
4. Save. Check the picture in a LINE chat with the bot.

If step 2 shows no picture field, look under the profile (Home) menu instead: LINE moved the setting there in Japan in August 2025. In the LINE Official Account app the path is ตั้งค่า > บัญชี.

## LINE cover image and status

Cover image (รูปพื้นหลัง): three friends on each side peek up from the bottom edge on a sun field, with the wordmark and the line "เรื่องเงินในทริป เราช่วยจดให้". The middle of the bottom edge is left empty, because LINE lays the profile picture over the cover there.

- File: `line-cover-1920x960.png`. The crop frame in LINE Official Account Manager is 2:1 (seen in the upload dialog on 5 Dec 2026), so the file is 2:1 and needs no cropping: leave the zoom slider at its lowest and the frame centred.
- LINE's help pages are out of date here. They give 1080 × 878 px and 375 × 238 px, and neither matches the dialog.
- The upload box accepts up to 10 MB; the file is under 0.1 MB. The cover can be changed once per hour.

Status (สถานะ, up to 60 characters in the Manager, one change per hour):

- Use `เรื่องเงินในทริป เราช่วยจดให้` (29 characters). It is the line the owner chose for sign-in.
- A longer option, the app's own description: `เก็บเงินก่อนเที่ยว จดรายจ่ายระหว่างทาง เคลียร์เงินตอนจบ` (55 characters).

Account name: `TRIP PUAN (ทริปป่วน)`. LINE locks the name for 7 days after each change.

## How the files were made

- The marks are hand-built SVG: plain paths, circles and rectangles, no embedded images.
- The wordmark was shaped with HarfBuzz from Anuphan and Unbounded (both SIL Open Font License, from Google Fonts) and saved as outlines.
- The PNGs were rendered from the SVGs in headless Chrome at 1× scale.
