import { beforeEach, expect, it } from "vitest";
import { mockSpawn } from "../test/setup";
import { pingCaddyUnixSocket, testUnixSocket } from "./caddy";

beforeEach(() => { mockSpawn.mockReset(); mockSpawn.mockResolvedValue("{}"); });

// Caddy 2.8 answers 403 "host not allowed" to "localhost" on a Unix socket.
it.each([
  ["the ping", () => pingCaddyUnixSocket()],
  ["the connection test", () => testUnixSocket("/run/caddy/admin.socket")],
])("sends a loopback address as the host over the Unix socket: %s", async (_name, call) => {
  expect(await call()).toBe(true);
  expect(mockSpawn.mock.lastCall?.[0]).toContain("http://127.0.0.1/config/");
});
