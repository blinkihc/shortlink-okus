import { describe, it, expect } from "bun:test";
import { exportLinksToJson, exportLinksToCsv, parseAndValidateJsonBackup, summarizeBackup } from "./backupHelper";
import { INITIAL_SEED_LINKS } from "../db/indexedDb";

describe("Backup & Recovery Helper Tests", () => {
  it("should export links to valid JSON string", () => {
    const jsonStr = exportLinksToJson(INITIAL_SEED_LINKS);
    const parsed = JSON.parse(jsonStr);
    expect(parsed.version).toBe("1.0");
    expect(parsed.links.length).toBe(INITIAL_SEED_LINKS.length);
  });

  it("should export links to valid CSV string", () => {
    const csvStr = exportLinksToCsv(INITIAL_SEED_LINKS);
    expect(csvStr.includes("ID,ShortSlug,ShortUrl")).toBe(true);
    expect(csvStr.includes("promo-kopi")).toBe(true);
  });

  it("should validate and parse imported JSON backup properly", () => {
    const jsonStr = exportLinksToJson(INITIAL_SEED_LINKS);
    const result = parseAndValidateJsonBackup(jsonStr);
    expect(result.success).toBe(true);
    expect(result.data?.length).toBe(INITIAL_SEED_LINKS.length);
  });

  it("should reject invalid JSON content", () => {
    const invalid = '{"random": 123}';
    const result = parseAndValidateJsonBackup(invalid);
    expect(result.success).toBe(false);
  });
});

it("keeps v1 backups free of legacy secrets including QR metadata", () => {
  const old = { ...INITIAL_SEED_LINKS[0], pinCode: crypto.randomUUID(), guestToken: crypto.randomUUID(),
    qrConfig: { moduleStyle: 'dot' as const, fgColor: '#000', bgColor: '#fff', frameType: 'none',
      hasLogo: false, ecLevel: 'H' as const, guestToken: crypto.randomUUID() } };
  const exported = exportLinksToJson([old]);
  expect(/pinCode|guestToken/.test(exported)).toBe(false);
  expect(JSON.parse(exported).links[0].qrConfig.moduleStyle).toBe('dot');
  const parsed = parseAndValidateJsonBackup(JSON.stringify({ links: [old] }));
  expect(parsed.success).toBe(true);
  expect(/pinCode|guestToken/.test(JSON.stringify(parsed))).toBe(false);
});

it('rejects local copies containing protected data and legacy guest credentials', async () => {
  const { canCacheLink } = await import('./linkFields');
  const link = INITIAL_SEED_LINKS[0];
  const old = { ...link, pinCode: crypto.randomUUID() };
  const oldGuest = { ...link, guestToken: crypto.randomUUID() };
  expect(canCacheLink(link)).toBe(true);
  expect(canCacheLink(old)).toBe(false);
  expect(canCacheLink(oldGuest)).toBe(false);
  expect(canCacheLink({ ...link, isProtected:true })).toBe(false);
});

it('reads all six v1 identities including a masked destination, also on its own', () => {
  const links = Array.from({ length: 6 }, (_, i) => ({
    ...INITIAL_SEED_LINKS[0], id: String(i), shortSlug: 'demo-' + i,
    originalUrl: i === 5 ? '' : 'https://example.invalid/' + i, isProtected: i === 5
  }));
  const mixed = parseAndValidateJsonBackup(exportLinksToJson(links));
  expect(mixed.data?.length).toBe(6);
  const locked = parseAndValidateJsonBackup(exportLinksToJson([links[5]]));
  expect(locked.data).toEqual([{ id: '5', shortSlug: 'demo-5' }]);
});

it('counts skipped rows without disclosing deleted or inaccessible identities or old fields', () => {
  const [current, other, deleted] = INITIAL_SEED_LINKS;
  const old = { ...current, category: 'Lama', pinCode: crypto.randomUUID(), originalUrl: 'https://lama.invalid' };
  const parsed = parseAndValidateJsonBackup(JSON.stringify({ itemCount: 99, links: [
    old, other, deleted, { ...current, shortSlug: 'berubah' }, old, null,
    { ...current, id: 4 }, { ...current, shortSlug: '  ' }
  ] }));
  if (!parsed.success) throw new Error('Cadangan tidak terbaca');
  expect(JSON.stringify(parsed)).not.toContain('lama.invalid');
  expect(summarizeBackup(parsed, [current])).toBe(
    '1 dari 8 entri cocok. 7 dilewati. 3 identitas tidak valid, 1 duplikat, 3 tidak tersedia untuk akun atau sesi ini.'
  );
  expect(summarizeBackup(parsed, [])).toContain('0 dari 8 entri cocok. 8 dilewati.');
});

it('reports unreadable, empty and entirely invalid backups safely', () => {
  for (const content of ['{', 'null', '{"links":[]}', '{"links":[{},null]}']) {
    expect(parseAndValidateJsonBackup(content).success).toBe(false);
  }
  expect(parseAndValidateJsonBackup('{"links":[{},null]}')).toMatchObject({
    error: '2 entri dilewati karena identitas tautan tidak valid.'
  });
});
