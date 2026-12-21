export interface FieldError {
  field: string;
  message: string;
}

/** A failure with a fixed code and status. Its message is safe to send. */
export class BffError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details: FieldError[] | undefined;

  constructor(statusCode: number, code: string, message: string, details?: FieldError[]) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/** An upstream error: a receiver fault. The reason is a fixed phrase, never receiver text or a URL. */
export class UpstreamError extends BffError {
  readonly operation: string;
  readonly reason: string;

  constructor(operation: string, reason: string) {
    super(502, 'UPSTREAM_ERROR', 'The receiver failed or did not reply in time.');
    this.operation = operation;
    this.reason = reason;
  }
}

export const eventNotFound = (): BffError => new BffError(404, 'NOT_FOUND', 'No stored event has this id.');

/** A contract break. Details are left out when the BFF cannot name the field, as for a receiver 400. */
export const invalidRequest = (details?: FieldError[]): BffError =>
  new BffError(400, 'VALIDATION_ERROR', 'The request breaks the contract.', details);

/** The core-api error envelope. */
export function errorBody(code: string, message: string, details?: FieldError[]) {
  return {
    error: { code, message, ...(details === undefined ? {} : { details }) },
  };
}
