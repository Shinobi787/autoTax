import { afterEach, describe, it, expect, vi } from "vitest";
import { POST } from "../src/app/api/investigate/route";
import {
  GeminiProvider,
  OpenAIProvider,
  investigateLive,
  selectLiveProvider,
} from "../src/lib/ai";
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
  it("supports GeminiProvider structured JSON output and x-goog-api-key header", async () => {
    vi.stubEnv("LIVE_AI_ENABLED", "true");
    vi.stubEnv("GEMINI_API_KEY", "unit-test-gemini-placeholder");
    vi.stubEnv("GEMINI_MODEL", "gemini-2.5-flash");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(demoInvestigate(invoices[0])) }],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const req = new Request("http://localhost/api/investigate", {
      method: "POST",
      headers: { "x-vercel-forwarded-for": "gemini-test-client" },
      body: JSON.stringify({ invoiceId: invoices[0].id, mode: "live" }),
    });
    const r = await POST(req);
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body.mode).toBe("live");
    expect(body.provider).toBe("Google Gemini");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("gemini-2.5-flash:generateContent");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "unit-test-gemini-placeholder",
    );
  });
  it("selects provider based on configured keys and validates Gemini model names", async () => {
    vi.stubEnv("GEMINI_API_KEY", "unit-test-gemini-placeholder");
    vi.stubEnv("GEMINI_MODEL", "bad model name!");
    expect(selectLiveProvider()?.name).toBe("Google Gemini");
    await expect(
      new GeminiProvider().investigate(invoices[0]),
    ).rejects.toThrow("Invalid Gemini model");
  });
});
