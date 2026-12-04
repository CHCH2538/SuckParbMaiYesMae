# Avatar

Every Member is a blobatar (blobatar.dev, MIT): a soft blob face generated from their name, animated (blink, look, breathe).

## States
- Paid: head filled in a primary (`--h`), eyes in its contrast colour (`--e`), `happy` expression, optional square tick badge (`tp-av__badge`).
- Not paid yet: `tp-av--unpaid`: the head is an `ink` outline with no fill, idle expression. The member is still there, just not filled in.

## Consumer provides
`<span class="tp-av" style="--h:<head>;--e:<eye>" role="img" aria-label="<name> <status>">` holding the blobatar SVG rendered with `palette:{head:"var(--h)",eye:"var(--e)"}`, `background:false`, `animate:"always"` (and `expression: happy` when paid). Heads cycle `cobalt`, `sun`, `tomato`, `navy`, `cream`; skip the colour of the screen they sit on. Eyes: `cream` on cobalt and navy heads, `navy` on the rest.
Sizes: default 44px, `tp-av--sm` 32px, `tp-av--lg` 72px. Stack with `tp-avs`.

## Don't
Don't fade unpaid avatars (they turn muddy) and don't use photos: everyone gets a blob, LINE photo or not.
