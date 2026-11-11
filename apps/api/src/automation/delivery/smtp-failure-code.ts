import { getSmtpErrorDetails } from "@kaneo/email";

// The server or the message was refused: sending again won't help.
const PERMANENT_CODES = new Set(["EAUTH", "EENVELOPE", "EMESSAGE"]);

/** Reduces an SMTP error to a code; only `smtp_transient` is retried. */
export function smtpFailureCode(error: unknown) {
  const { code, responseCode } = getSmtpErrorDetails(error) as {
    code: string;
    responseCode?: number;
  };
  if ((responseCode ?? 0) >= 500 || PERMANENT_CODES.has(code))
    return "smtp_rejected";
  return "smtp_transient";
}
