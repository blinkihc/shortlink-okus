import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { useAuthStore } from "./useAuthStore";
import { useLinkStore } from "./useLinkStore";

describe("Zustand useLinkStore Tests", () => {
  const originalFetch = globalThis.fetch;
  const input = { originalUrl: "https://example.invalid/a", category: "Promo", shortSlug: "local" };
  const state = useLinkStore.getState;
  let transport: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  beforeEach(async () => {
    const token = crypto.randomUUID();
    useAuthStore.setState({ guestToken: token, user: null });
    const modules = "../../server/testApp";
    const { app } = await import(modules);
    transport = async (path, init) => {
      if (new Headers(init?.headers).get('x-guest-token') !== token) throw new Error('Bukti tamu berbeda');
      return app.fetch(new Request("https://qa.invalid" + path, init));
    };
    globalThis.fetch = transport as typeof fetch;
    await useLinkStore.getState().resetToDefault();
  });

  afterEach(() => { globalThis.fetch = originalFetch; });

  it("waits for confirmation and rejects denied updates", async () => {
    const first = await state().addLink(input);
    globalThis.fetch = Object.assign(async () => Response.json({ success:false }, {status:404}), { preconnect: originalFetch.preconnect });
    const pending = state().togglePin(first.id);
    expect(state().links[0]?.isPinned).toBe(false);
    await pending;
    await state().deleteLink(first.id);
    expect(state().links[0]?.id).toBe(first.id);
    expect(state().toastSuccess).toBe(false);
    await expect(state().addLink(input)).rejects.toThrow();
    expect(state().links.length).toBe(1);
    await state().initializeStore();
    expect(state().loadFailed).toBe(true);
  });

  it("rechecks only once after a lost response without repeating the change", async () => {
    const calls: string[] = [];
    globalThis.fetch = (async (path: RequestInfo | URL, init?: RequestInit) => {
      calls.push(init?.method || 'GET');
      const response = await transport(path, init);
      if (init?.method === 'POST') throw new Error('Respons hilang');
      return response;
    }) as typeof fetch;
    await expect(state().addLink({ ...input, shortSlug:'lost' })).rejects.toThrow();
    expect(calls).toEqual(['POST','GET']);
    expect(state().links.length).toBe(1);
    expect(state().toastSuccess).toBe(false);
  });

  it("should reset to empty links", () => {
    const { links } = useLinkStore.getState();
    expect(links.length).toBe(0);
  });

  it("should add a new link successfully", async () => {
    const initialCount = useLinkStore.getState().links.length;
    const newLink = await useLinkStore.getState().addLink({
      originalUrl: "https://example.invalid/flash-sale",
      shortSlug: "flash-sale-99",
      category: "Promo"
    });

    expect(newLink.shortSlug).toBe("flash-sale-99");
    expect(newLink.shortUrl).toBe("https://osela.id/flash-sale-99");
    expect(useLinkStore.getState().links.length).toBe(initialCount + 1);
  });

  it("should toggle pin status of a link", async () => {
    const newLink = await useLinkStore.getState().addLink({
      originalUrl: "https://example.invalid/flash-sale",
      shortSlug: "flash-sale-pin",
      category: "Promo"
    });
    const initialPinned = newLink.isPinned;

    await useLinkStore.getState().togglePin(newLink.id);
    const updated = useLinkStore.getState().links.find(l => l.id === newLink.id);
    expect(updated?.isPinned).toBe(!initialPinned);
  });

  it("should delete a link", async () => {
    const newLink = await useLinkStore.getState().addLink({
      originalUrl: "https://example.invalid/flash-sale",
      shortSlug: "flash-sale-del",
      category: "Promo"
    });
    const countBefore = useLinkStore.getState().links.length;

    await useLinkStore.getState().deleteLink(newLink.id);
    expect(useLinkStore.getState().links.length).toBe(countBefore - 1);
    expect(useLinkStore.getState().links.some(l => l.id === newLink.id)).toBe(false);
  });
});
