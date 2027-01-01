import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetHost } from "@rxtx4816/cockpit-plugin-base-react/host";
import { installFakeHost } from "@rxtx4816/cockpit-plugin-base-react/testing/host";
import { mockSpawn } from "../test/setup";
import { validateCaddyfile } from "./systemd";

const DIR = "/tmp/.cockpit-caddy-validate.abc";

beforeEach(() => { mockSpawn.mockReset(); mockSpawn.mockResolvedValue(""); });
afterEach(() => resetHost());

describe("validateCaddyfile", () => {
  it("writes the draft inside a private folder and removes that folder", async () => {
    const host = installFakeHost().onRun(["mktemp", "-d"], `${DIR}\n`);
    await validateCaddyfile("secret");
    expect(host.calls.filter(c => c.kind === "write").map(c => c.path)).toEqual([`${DIR}/Caddyfile`]);
    expect(mockSpawn.mock.lastCall?.[0]).toEqual(["rm", "-rf", "--", DIR]);
  });

  it("reports a failed write as itself, not as an invalid Caddyfile", async () => {
    const host = installFakeHost().onRun(["mktemp", "-d"], DIR);
    host.writeFile = async () => { throw new Error("disk full"); };
    await expect(validateCaddyfile("x")).rejects.toThrow("disk full");
    expect(mockSpawn.mock.lastCall?.[0]).toEqual(["rm", "-rf", "--", DIR]);
  });

  // #394: Caddy prints its log as JSON lines, and the reason is only the last one's message.
  it("reports only Caddy's message when it refuses the draft", async () => {
    installFakeHost().onRun(["mktemp", "-d"], DIR);
    const output = [
      '{"level":"info","ts":1798839010.7,"msg":"using config from file","file":"/tmp/x/Caddyfile"}',
      '{"level":"error","ts":1798839010.8,"msg":"adapting config using caddyfile: unrecognized directive: foo"}',
    ].join("\n");
    mockSpawn.mockImplementationOnce(() => Object.assign(Promise.reject(new Error("exit 1")), {
      stream: (cb: (chunk: string) => void) => cb(output),
    }));
    await expect(validateCaddyfile("foo")).rejects.toThrow(/^adapting config using caddyfile: unrecognized directive: foo$/);
  });
});
