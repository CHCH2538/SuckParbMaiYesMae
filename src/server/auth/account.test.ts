import { AppwriteException } from "node-appwrite";
import { describe, expect, it, vi, type Mock } from "vitest";
import { signInLineProfile, type AccountUsersApi } from "./account";

const profile = { lineUserId: "U0123456789abcdef0123456789abcdef", displayName: "แพร", pictureUrl: "https://profile.line-scdn.net/p" };

type FakeUsers = { [K in keyof AccountUsersApi]: Mock<AccountUsersApi[K]> };

function fakeUsers(existing: { name: string; prefs: Record<string, unknown> } | null): FakeUsers {
  return {
    get: vi.fn(async ({ userId }: { userId: string }) => {
      if (!existing) throw new AppwriteException("User not found", 404, "user_not_found");
      return { $id: userId, ...existing };
    }),
    create: vi.fn(async ({ userId, name }: { userId: string; name?: string }) => ({ $id: userId, name: name ?? "", prefs: {} })),
    updateName: vi.fn(async () => ({})),
    updatePrefs: vi.fn(async () => ({})),
    createSession: vi.fn(async () => ({ secret: "session-secret", expire: "2027-01-01T00:00:00.000+00:00" })),
  };
}

describe("signInLineProfile", () => {
  it("creates an account keyed on the LINE user ID for a first sign-in", async () => {
    const users = fakeUsers(null);
    const session = await signInLineProfile(profile, users);

    expect(users.create).toHaveBeenCalledWith({ userId: profile.lineUserId, name: "แพร" });
    expect(users.updatePrefs).toHaveBeenCalledWith({ userId: profile.lineUserId, prefs: { linePictureUrl: profile.pictureUrl } });
    expect(users.createSession).toHaveBeenCalledWith({ userId: profile.lineUserId });
    expect(session).toEqual({ secret: "session-secret", expiresAt: new Date("2027-01-01T00:00:00.000Z") });
  });

  it("refreshes the name and picture of a returning account, keeping other prefs", async () => {
    const users = fakeUsers({ name: "ชื่อเก่า", prefs: { theme: "dark", linePictureUrl: "https://old" } });
    await signInLineProfile(profile, users);

    expect(users.create).not.toHaveBeenCalled();
    expect(users.updateName).toHaveBeenCalledWith({ userId: profile.lineUserId, name: "แพร" });
    expect(users.updatePrefs).toHaveBeenCalledWith({
      userId: profile.lineUserId,
      prefs: { theme: "dark", linePictureUrl: profile.pictureUrl },
    });
  });

  it("skips writes when nothing changed", async () => {
    const users = fakeUsers({ name: "แพร", prefs: { linePictureUrl: profile.pictureUrl } });
    await signInLineProfile(profile, users);
    expect(users.updateName).not.toHaveBeenCalled();
    expect(users.updatePrefs).not.toHaveBeenCalled();
  });

  it("caps very long LINE names to Appwrite's 128 characters", async () => {
    const users = fakeUsers(null);
    await signInLineProfile({ ...profile, displayName: "ก".repeat(300) }, users);
    expect((users.create.mock.calls[0]![0] as { name: string }).name).toHaveLength(128);
  });

  it("does not swallow errors other than not-found", async () => {
    const users = fakeUsers(null);
    users.get.mockRejectedValueOnce(new AppwriteException("boom", 500, "general_unknown"));
    await expect(signInLineProfile(profile, users)).rejects.toThrow("boom");
    expect(users.create).not.toHaveBeenCalled();
  });
});
