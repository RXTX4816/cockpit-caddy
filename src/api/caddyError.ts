import { parseCaddyLogLine } from "./caddyLog";

/**
 * The reason in the output of a refused `caddy validate` (#394): the `Error:` line some Caddy
 * versions end with, else the message of the last log line with level error, else all of it.
 */
export function caddyErrorMessage(output: string): string {
  const text = output.trim();
  const lines = text.split("\n").map(l => l.trim());
  const errorLine = lines.find(l => /^Error:/i.test(l));
  if (errorLine) return errorLine.replace(/^Error:\s*/i, "");
  return lines.map(parseCaddyLogLine).filter(l => l.level === "error" && l.msg).pop()?.msg ?? text;
}
