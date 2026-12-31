export const EXIT = {
  success: 0,
  policy: 1,
  usage: 2,
  system: 3,
} as const;

/** An error the user can act on; printed as one line, never a stack trace. */
export class CliError extends Error {
  constructor(
    message: string,
    readonly exitCode: number,
    readonly nextStep?: string,
  ) {
    super(message);
  }
}

export interface GlobalOptions {
  quiet: boolean;
  noColor: boolean;
}

/**
 * Color is used sparingly and only on a terminal. It is disabled by
 * --no-color, a non-empty NO_COLOR, TERM=dumb, or a non-TTY stream.
 * FORCE_COLOR (non-zero) enables it for testing and pagers.
 */
export function colorEnabled(options: GlobalOptions, stream: NodeJS.WriteStream = process.stdout): boolean {
  if (options.noColor) return false;
  if (process.env.NO_COLOR) return false;
  if (process.env.TERM === "dumb") return false;
  if (process.env.FORCE_COLOR && process.env.FORCE_COLOR !== "0") return true;
  return Boolean(stream.isTTY);
}

export function paint(options: GlobalOptions, code: string, text: string): string {
  return colorEnabled(options) ? `\u001b[${code}m${text}\u001b[0m` : text;
}

export const green = (options: GlobalOptions, text: string): string => paint(options, "32", text);
export const red = (options: GlobalOptions, text: string): string => paint(options, "31", text);
export const yellow = (options: GlobalOptions, text: string): string => paint(options, "33", text);

export function printInfo(options: GlobalOptions, message: string): void {
  if (!options.quiet) console.log(message);
}
