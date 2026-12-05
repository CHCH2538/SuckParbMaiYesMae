import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Security MUST 13 (SUC-29): Claude's tools reach data only through the same gated reads and mutations
 * the screens use, so this layer can't add a second permission path. Nothing under src/server/mcp may
 * import the Appwrite SDK, the table names or a database handle, and from the data layer it takes only
 * `get…For` / `list…For` reads (each checks the actor itself), the two errors, and types. The `(db, …)`
 * helpers that trust the page to have checked first are named below so they stay out.
 */

const DIR = join(process.cwd(), "src", "server", "mcp");
const BANNED_MODULES = [/^node-appwrite/, /(^|\/)data\/db$/, /(^|\/)data\/schema$/, /(^|\/)server\/appwrite$/, /^\.\.\/appwrite$/];
const BANNED_NAMES = ["TABLES", "tablesDb", "createAdminClient", "getAccountChangedNotice", "getSettlementRow", "getWalletRow", "getMoneyHolderName", "getSlipRow"];
const DATA_VALUES = /^((get|list)[A-Za-z]+For|ForbiddenError|InvalidInputError)$/;

type Import = { file: string; from: string; names: string[]; typeOnly: boolean };

function importsOf(file: string): Import[] {
  const source = readFileSync(join(DIR, file), "utf8");
  return [...source.matchAll(/import\s+(type\s+)?([\s\S]*?)\s+from\s+["']([^"']+)["']/g)].map(([, type, clause, from]) => ({
    file,
    from: from!,
    typeOnly: Boolean(type),
    names: [...clause!.matchAll(/(?:^|[{,\s])(type\s+)?([A-Za-z_$][\w$]*)(?:\s+as\s+[\w$]+)?/g)]
      .filter(([, inlineType]) => !inlineType)
      .map(([, , name]) => name!)
      .filter((name) => name !== "type"),
  }));
}

const sources = readdirSync(DIR).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
const imports = sources.flatMap(importsOf);

describe("src/server/mcp imports", () => {
  it("finds the modules it checks (the scan itself works)", () => {
    expect(sources).toEqual(expect.arrayContaining(["protocol.ts", "registry.ts", "tools.ts"]));
    expect(imports.some((i) => i.from === "../data/trips" && i.names.includes("listTripsFor"))).toBe(true);
  });

  it("never imports node-appwrite, the table names or a database handle", () => {
    expect(imports.filter((i) => BANNED_MODULES.some((re) => re.test(i.from))).map((i) => `${i.file}: ${i.from}`)).toEqual([]);
    expect(imports.flatMap((i) => i.names.filter((n) => BANNED_NAMES.includes(n)).map((n) => `${i.file}: ${n}`))).toEqual([]);
  });

  it("takes only gated get…For / list…For reads and the two errors from the data layer", () => {
    const fromData = imports.filter((i) => /(^|\/)data\//.test(i.from) && !i.typeOnly);
    expect(fromData.flatMap((i) => i.names.filter((n) => !DATA_VALUES.test(n)).map((n) => `${i.file}: ${n} from ${i.from}`))).toEqual([]);
  });

  it("no source file under src/server/mcp builds a client or names a table", () => {
    for (const file of sources) expect(readFileSync(join(DIR, file), "utf8")).not.toMatch(/new (TablesDB|Client|Users)\b|databaseId|tableId/);
  });
});
