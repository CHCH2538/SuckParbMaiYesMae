import { Section } from "@/components/tp";
import { getStrings } from "@/strings";
import type { CelebrationToShareView } from "./load-celebration-share";
import { ShareToGroupButton } from "./share-to-group-button";

/**
 * SUC-45: "แชร์ในกลุ่ม" for the celebration card the bot couldn't push, on the confirmation's result.
 * shareTargetPicker sends it as the person's own message.
 */
export function CelebrationShare({ share }: { share: CelebrationToShareView }) {
  const t = getStrings().share.celebration;
  return (
    <Section title={t.title} className="mt-2 mb-4">
      <p className="m-0 mt-1.5 mb-3 text-small text-ink-muted">{t.body}</p>
      <ShareToGroupButton messages={share.messages} fallbackUrl={share.fallbackUrl} label={t.button} />
    </Section>
  );
}
