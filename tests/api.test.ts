import { afterEach, describe, it, expect, vi } from "vitest";
import { POST } from "../src/app/api/investigate/route";
import { OpenAIProvider, investigateLive } from "../src/lib/ai";
import { invoices } from "../src/lib/fixtures";
import { demoInvestigate } from "../src/lib/rules";
const request = (body: unknown) =>
  new Request("http://localhost/api/investigate", {
    method: "POST",
    body: JSON.stringify(body),
  });
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
describe("restricted investigation endpoint", () => {
  it("runs demo without credentials", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const r = await POST(request({ invoiceId: invoices[0].id, mode: "demo" }));
    expect(r.status).toBe(200);
    expect((await r.json()).mode).toBe("demo");
  });
  it("rejects arbitrary uploaded records", async () => {
    const r = await POST(
      request({
        invoiceId: invoices[0].id,
        mode: "demo",
        invoice: { secret: "not allowed" },
      }),
    );
    expect(r.status).toBe(400);
  });
  it("limits request size even without content-length", async () => {
    expect((await POST(request({ data: "x".repeat(1000) }))).status).toBe(413);
  });
  it("rejects unknown invoice ids", async () =>
    expect(
      (await POST(request({ invoiceId: "SYN-2026-9999", mode: "demo" })))
        .status,
    ).toBe(404));
  it("offers explicit fallback when live is unavailable", async () => {
    vi.stubEnv("LIVE_AI_ENABLED", "false");
    const r = await POST(request({ invoiceId: invoices[0].id, mode: "live" }));
    expect(r.status).toBe(503);
    expect((await r.json()).error).toContain("demo");
  });
  it("records actual provider identity and validates output", async () => {
    const r = await investigateLive(invoices[0], {
      name: "Test provider",
      investigate: async () => demoInvestigate(invoices[0]),
    });
    expect(r.provider).toBe("Test provider");
    expect(r.mode).toBe("live");
    expect(r.latencyMs).toBeGreaterThanOrEqual(0);
  });
  it("rejects provider hallucinations", async () => {
    await expect(
      investigateLive(invoices[0], {
        name: "Test",
        investigate: async () => ({
          ...demoInvestigate(invoices[0]),
          evidenceIds: ["invented"],
        }),
      }),
    ).rejects.toThrow("Unknown evidence");
  });
  it("has a 20 second abort deadline and propagates timeout", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError")),
    );
    await expect(
      new OpenAIProvider().investigate(invoices[0]),
    ).rejects.toThrow();
    expect(timeout).toHaveBeenCalledWith(20000);
  });
  it("returns fallback on provider failure without leaking provider details", async () => {
    vi.stubEnv("LIVE_AI_ENABLED", "true");
    vi.stubEnv("OPENAI_API_KEY", "unit-test-placeholder");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("sensitive upstream text")),
    );
    const r = await POST(request({ invoiceId: invoices[0].id, mode: "live" }));
    expect(r.status).toBe(503);
    const body = await r.text();
    expect(body).toContain("demo");
    expect(body).not.toContain("sensitive");
  });
  it("enforces the per-client live request limit", async () => {
    vi.stubEnv("LIVE_AI_ENABLED", "true");
    vi.stubEnv("OPENAI_API_KEY", "unit-test-placeholder");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    let last: Response | undefined;
    for (let n = 0; n < 6; n++)
      last = await POST(request({ invoiceId: invoices[0].id, mode: "live" }));
    expect(last!.status).toBe(429);
  });
});
