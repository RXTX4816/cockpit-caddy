import { createTarArchive, type TarCreateResult } from "@rxtx4816/cockpit-plugin-base-react/lib/tar";
import { getHost } from "@rxtx4816/cockpit-plugin-base-react/host";

const ROOT = { superuser: "require" } as const;
const TMP_PREFIX = ".cockpit-caddy-backup.";

/**
 * Archives /etc/caddy as `destDir/filename`, readable by root only: it holds dns.env and
 * everything else that is private in there.
 *
 * tar creates its file world-readable, so it is written inside a private folder and only moved
 * out once it is complete and has its final permissions.
 */
export async function createConfigBackup(destDir: string, filename: string): Promise<TarCreateResult> {
  const host = getHost();
  await host.run(["mkdir", "-p", "--", destDir], ROOT);
  const tmpDir = (await host.run(["mktemp", "-d", "-p", destDir, `${TMP_PREFIX}XXXXXXXXXX`], ROOT)).trim();
  try {
    const tmpArchive = `${tmpDir}/archive`;
    const result = await createTarArchive(tmpArchive, "/etc", "caddy", {
      // The destination is usually /etc/caddy itself, so keep the archive out of itself.
      exclude: ["*.tar.gz", `${TMP_PREFIX}*`],
      ...ROOT,
    });
    await host.run(["chmod", "600", "--", tmpArchive], ROOT);
    await host.run(["mv", "-fT", "--", tmpArchive, `${destDir}/${filename}`], ROOT);
    return result;
  } finally {
    await host.run(["rm", "-rf", "--", tmpDir], ROOT).catch(() => { /* the backup itself is done */ });
  }
}
