import { describe, it, expect } from "vitest";
import { encrypt, decrypt } from "../src/client/lib/crypto";

const MALFORMED = "This encrypted slip is malformed.";
const WRONG_PASSPHRASE = "Wrong passphrase — could not decrypt.";

describe("decrypt", () => {
  it("decrypts a slip encrypted with the same passphrase", async () => {
    const envelope = await encrypt("hello logs", "secret");
    expect(await decrypt(envelope, "secret")).toBe("hello logs");
  });

  it("reports a wrong passphrase", async () => {
    const envelope = await encrypt("hello", "secret");
    await expect(decrypt(envelope, "nope")).rejects.toThrow(WRONG_PASSPHRASE);
  });

  it("reports malformed envelopes with invalid base64", async () => {
    const envelope = await encrypt("hello", "secret");
    const bad = envelope.replace(/:[A-Za-z0-9+/=]+:/, ":!!!:");
    await expect(decrypt(bad, "secret")).rejects.toThrow(MALFORMED);
  });

  it("reports malformed envelopes with wrong field lengths", async () => {
    const envelope = await encrypt("hello", "secret");
    const parts = envelope.slice("slip-enc:1:".length).split(":");
    const shortIv = "slip-enc:1:" + [parts[0], "YQ==", parts[2]].join(":");
    await expect(decrypt(shortIv, "secret")).rejects.toThrow(MALFORMED);
  });

  it("reports tampered ciphertext as wrong passphrase, not malformed", async () => {
    const envelope = await encrypt("hello", "secret");
    const tampered = envelope.slice(0, -1) + (envelope.endsWith("A") ? "B" : "A");
    await expect(decrypt(tampered, "secret")).rejects.toThrow(WRONG_PASSPHRASE);
  });
});
