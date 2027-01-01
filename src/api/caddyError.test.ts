import { describe, expect, it } from "vitest";
import { caddyErrorMessage } from "./caddyError";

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
