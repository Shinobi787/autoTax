import { z } from "zod";
import { invoices } from "@/lib/fixtures";
import { demoInvestigate } from "@/lib/rules";
import { investigateLive, selectLiveProvider } from "@/lib/ai";
export const runtime = "nodejs";
export const maxDuration = 30;
const requestSchema = z
  .object({
    invoiceId: z.string().regex(/^SYN-2026-\d{4}$/),
    mode: z.enum(["demo", "live"]),
  })
  .strict();
const windows = new Map<string, { count: number; expires: number }>();
let globalWindow = { count: 0, expires: 0 };
export async function POST(request: Request) {
  const reply = (body: unknown, status = 200) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (Number(request.headers.get("content-length") || 0) > 512)
    return reply({ error: "Request too large." }, 413);
  let raw = "";
  try {
    const reader = request.body?.getReader();
    if (!reader) return reply({ error: "Request body required." }, 400);
    let size = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 512) {
        await reader.cancel();
        return reply({ error: "Request too large." }, 413);
      }
      raw += new TextDecoder().decode(chunk.value);
    }
  } catch {
    return reply({ error: "Invalid request." }, 400);
  }
  let input;
  try {
    input = requestSchema.parse(JSON.parse(raw));
  } catch {
    return reply(
      {
        error:
          "Only a synthetic invoice ID and an investigation mode are accepted.",
      },
      400,
    );
  }
  const invoice = invoices.find((i) => i.id === input.invoiceId);
  if (!invoice) return reply({ error: "Synthetic invoice not found." }, 404);
  if (input.mode === "demo")
    return reply({
      investigation: demoInvestigate(invoice),
      mode: "demo",
      provider: "Deterministic examples",
      latencyMs: 0,
    });
  const provider =
    process.env.LIVE_AI_ENABLED === "true" ? selectLiveProvider() : null;
  if (!provider)
    return reply(
      {
        error:
          "Live AI is not configured. Choose demo mode or continue manually.",
      },
      503,
    );
  const now = Date.now(),
    key = request.headers.get("x-vercel-forwarded-for") || "local";
  for (const [k, v] of windows) if (v.expires < now) windows.delete(k);
  if (globalWindow.expires < now)
    globalWindow = { count: 0, expires: now + 3600000 };
  const window = windows.get(key) || { count: 0, expires: now + 60000 };
  if (window.count >= 5 || globalWindow.count >= 50)
    return reply(
      {
        error:
          "Investigation limit reached. Continue in demo mode or manually.",
      },
      429,
    );
  window.count++;
  globalWindow.count++;
  windows.set(key, window);
  try {
    return reply(await investigateLive(invoice, provider));
  } catch {
    return reply(
      {
        error:
          "Live AI could not return a verified investigation. Choose demo mode or continue manually.",
      },
      503,
    );
  }
}
