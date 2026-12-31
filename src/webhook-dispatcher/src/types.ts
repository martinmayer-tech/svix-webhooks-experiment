/** The core-api event detail the dispatcher forwards. `data` stays opaque here: api-events validates it. */
export interface EventDetail {
  id: string;
  type: string;
  /** The partner of a customer or order event. A catalogue event has none (ADR-0053). */
  partnerId?: string;
  occurredAt: string;
  data: unknown;
}

/** The subset of the Fastify (pino) logger the dispatcher uses. */
export interface Logger {
  info(obj: object, msg: string): void;
  error(obj: object, msg: string): void;
}

/**
 * True for a Svix 409 (already exists). Svix throws an ApiException that carries the HTTP status in `code`.
 * A repeat create of the same event type or message is not a failure.
 */
export function isConflict(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 409;
}
