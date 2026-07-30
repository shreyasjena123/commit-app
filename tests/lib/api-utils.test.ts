import { describe, it, expect, vi } from "vitest";
import { readJsonBody } from "@/lib/api-utils";

describe("readJsonBody", () => {
  it("returns the parsed body on success", async () => {
    const request = { json: vi.fn().mockResolvedValue({ hello: "world" }) };

    expect(await readJsonBody(request)).toEqual({
      ok: true,
      body: { hello: "world" },
    });
  });

  it("reports failure instead of throwing on malformed JSON", async () => {
    const request = {
      json: vi.fn().mockRejectedValue(new SyntaxError("Unexpected token")),
    };

    expect(await readJsonBody(request)).toEqual({ ok: false });
  });

  it("treats a null body as a successful parse", async () => {
    const request = { json: vi.fn().mockResolvedValue(null) };

    expect(await readJsonBody(request)).toEqual({ ok: true, body: null });
  });
});
