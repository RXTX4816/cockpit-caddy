import { i18n } from "@rxtx4816/cockpit-plugin-base-react/i18n";
import { parseCaddyLogLine } from "./caddyLog";

/**
 * The reason in the output of a refused `caddy validate` (#394): the `Error:` line some Caddy
 * versions end with, else the message of the last log line with level error, else all of it.
 */
export function caddyErrorMessage(output: string): string {
  const text = output.trim();
  const lines = text.split("\n").map(l => l.trim());
  const errorLine = lines.find(l => /^Error:/i.test(l));
  if (errorLine) return explainCaddyError(errorLine.replace(/^Error:\s*/i, ""));
  return explainCaddyError(lines.map(parseCaddyLogLine).filter(l => l.level === "error" && l.msg).pop()?.msg ?? text);
}

/**
 * Caddy's message, or what to change when it only names its internals. All sites without a hostname
 * share one automation policy, so `tls internal` on one next to another without `tls` is refused (#393).
 */
export function explainCaddyError(message: string): string {
  const conflict = message.includes("default/catch-all policy") && message.includes("certmagic.Issuer(nil)")
    && message.includes("caddytls.InternalIssuer");
  return conflict ? i18n.t("errors.hostless_tls_conflict", { off: i18n.t("tls_mode.off") }) : message;
}
