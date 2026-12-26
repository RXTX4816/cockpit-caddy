import { beforeEach, describe, expect, it } from "vitest";
import { mockSpawn } from "../test/setup";
import { createConfigBackup } from "./backup";

const TMP = "/etc/caddy/.cockpit-caddy-backup.abc";
const DEST = "/etc/caddy/caddy-config-1.tar.gz";

/** Runs a backup in which `failing` fails, and returns the commands it used. */
async function backup(failing?: string) {
  mockSpawn.mockImplementation((argv: string[]) => {
    if (argv[0] === failing || (failing === "tar" && argv[0] === "ls")) return Promise.reject(new Error(`${failing} failed`));
    return Promise.resolve(argv[0] === "mktemp" ? `${TMP}\n` : "");
  });
  const error = await createConfigBackup("/etc/caddy", "caddy-config-1.tar.gz").then(() => null, (e: Error) => e.message);
  return { error, argvs: mockSpawn.mock.calls.map(c => c[0] as string[]) };
}

beforeEach(() => { mockSpawn.mockReset(); });

describe("createConfigBackup", () => {
  it("keeps the archive in a private folder until its permissions are set", async () => {
    const { error, argvs } = await backup();
    expect(error).toBeNull();
    expect(argvs.map(a => a[0])).toEqual(["mkdir", "mktemp", "tar", "chmod", "mv", "rm"]);
    expect(argvs[2]).toContain(`${TMP}/archive`);
    expect(argvs[2]).toContain("--exclude=.cockpit-caddy-backup.*");
    expect(argvs[3]).toEqual(["chmod", "600", "--", `${TMP}/archive`]);
    expect(argvs[4]).toEqual(["mv", "-fT", "--", `${TMP}/archive`, DEST]);
    expect(argvs[5]).toEqual(["rm", "-rf", "--", TMP]);
  });

  it.each(["tar", "chmod"])("publishes nothing and cleans up when %s fails", async cmd => {
    const { error, argvs } = await backup(cmd);
    expect(error).toContain(`${cmd} failed`);
    expect(argvs.some(a => a[0] === "mv")).toBe(false);
    expect(argvs[argvs.length - 1]).toEqual(["rm", "-rf", "--", TMP]);
  });
});
