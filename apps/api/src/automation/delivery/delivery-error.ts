import { OutboundRequestError } from "../../utils/outbound-request";

/** A failed attempt, reduced to a code: no URL, body or credential. */
export class DeliveryError extends Error {
  constructor(
    readonly code: string,
    readonly statusCode: number | null = null,
  ) {
    super(code);
  }
}

export function toDeliveryError(error: unknown): DeliveryError {
  if (error instanceof DeliveryError) return error;
  if (error instanceof OutboundRequestError)
    return new DeliveryError(error.reason, error.status ?? null);
  return new DeliveryError("network");
}
