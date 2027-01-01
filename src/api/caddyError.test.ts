import { describe, expect, it } from "vitest";
import { caddyErrorMessage, explainCaddyError } from "./caddyError";

// #394: what `caddy validate` prints when it refuses a config.
describe("caddyErrorMessage", () => {
  it("takes the message of the last JSON error line", () => {
    const output = [
      '{"level":"info","ts":1798839010.7,"msg":"using config from file","file":"/etc/caddy/Caddyfile"}',
      '{"level":"error","ts":1798839010.8,"msg":"an earlier problem"}',
      '{"level":"error","ts":1798839010.9,"msg":"adapting config using caddyfile: unrecognized directive: foo"}',
    ].join("\n");
    expect(caddyErrorMessage(output)).toBe("adapting config using caddyfile: unrecognized directive: foo");
  });

  it("prefers the Error: line, which some Caddy versions print after their log", () => {
    const output = '{"level":"error","ts":1798839010.8,"msg":"an earlier problem"}\nError: loading the config failed';
    expect(caddyErrorMessage(output)).toBe("loading the config failed");
  });

  it("keeps the whole output when it holds no error line", () => {
    expect(caddyErrorMessage(" caddy: command not found\n")).toBe("caddy: command not found");
    expect(caddyErrorMessage('{"level":"error","ts":1}')).toBe('{"level":"error","ts":1}');
  });
});

// #393: messages as Caddy 2.11.7 prints them.
describe("explainCaddyError", () => {
  const conflict = (a: string, b: string) => "adapting config using caddyfile: automation policy from site block is also default/catch-all policy "
    + `because of key without hostname, and the two are in conflict: []certmagic.Issuer${a} != []certmagic.Issuer${b}`;
  const internal = "{(*caddytls.InternalIssuer)(0x160e9c98bd70)}";

  it("says what to change when only one of two sites without a hostname uses the internal CA", () => {
    for (const message of [conflict("(nil)", internal), conflict(internal, "(nil)")]) {
      expect(explainCaddyError(message)).toContain("Sites without a hostname must share one HTTPS setting");
    }
    expect(caddyErrorMessage(JSON.stringify({ level: "error", msg: conflict("(nil)", internal) }))).toContain("Sites without a hostname");
  });

  it("leaves other errors as Caddy wrote them", () => {
    const lifetimes = conflict(internal, internal);
    expect(explainCaddyError(lifetimes)).toBe(lifetimes);
    expect(explainCaddyError("unrecognized directive: foo")).toBe("unrecognized directive: foo");
  });
});
