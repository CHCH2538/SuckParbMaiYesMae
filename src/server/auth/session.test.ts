import { beforeEach, describe, expect, it, vi } from "vitest";

// The session cookie and Appwrite's account endpoints, as getActor sees them.
let cookie: string | undefined;
let account: () => Promise<{ $id: string; name: string }>;
let session: () => Promise<{ $createdAt: string }>;

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (cookie ? { value: cookie } : undefined) }) }));
vi.mock("../appwrite", () => ({ createSessionClient: () => ({}), createAdminClient: () => ({}) }));
vi.mock("node-appwrite", async (original) => ({
  ...(await original<typeof import("node-appwrite")>()),
  Account: class {
    get = () => account();
    getSession = () => session();
  },
}));

const { getActor } = await import("./session");

const TON = "U0123456789abcdef0123456789abcdef";

beforeEach(() => {
  cookie = "a-session-secret";
  account = async () => ({ $id: TON, name: "ต้น" });
  session = async () => ({ $createdAt: "2026-12-05T11:55:00.000+00:00" });
});

describe("getActor (SUC-48: when the session opened)", () => {
  it("carries when the current session opened, as the sign-in time", async () => {
    expect(await getActor()).toEqual({ userId: TON, name: "ต้น", signedInAt: "2026-12-05T11:55:00.000+00:00" });
  });

  it("still signs the person in when the session time can't be read, but never as fresh", async () => {
    session = async () => {
      throw new Error("unavailable");
    };
    expect(await getActor()).toEqual({ userId: TON, name: "ต้น" });
  });

  it("is nobody without a cookie or with a session Appwrite refuses", async () => {
    account = async () => {
      throw new Error("401");
    };
    expect(await getActor()).toBeNull();
    cookie = undefined;
    expect(await getActor()).toBeNull();
  });
});
