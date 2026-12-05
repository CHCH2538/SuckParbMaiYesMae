import { describe, expect, it, vi } from "vitest";
import { saveLocalePref } from "./locale-pref";

const account = (prefs: Record<string, unknown>) => ({
  getPrefs: vi.fn(async () => prefs),
  updatePrefs: vi.fn(async () => ({})),
});

describe("saveLocalePref", () => {
  it("adds the locale and keeps the other prefs", async () => {
    const api = account({ linePictureUrl: "https://profile.line-scdn.net/x" });
    await saveLocalePref(api, "en");
    expect(api.updatePrefs).toHaveBeenCalledWith({ prefs: { linePictureUrl: "https://profile.line-scdn.net/x", locale: "en" } });
  });

  it("replaces an earlier choice", async () => {
    const api = account({ locale: "en" });
    await saveLocalePref(api, "th");
    expect(api.updatePrefs).toHaveBeenCalledWith({ prefs: { locale: "th" } });
  });

  it("writes nothing when it is already saved", async () => {
    const api = account({ locale: "th" });
    await saveLocalePref(api, "th");
    expect(api.updatePrefs).not.toHaveBeenCalled();
  });
});
