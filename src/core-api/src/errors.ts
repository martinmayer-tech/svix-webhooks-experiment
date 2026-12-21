export interface ErrorDetail {
  field: string;
  message: string;
}

export interface ErrorEnvelope {
  error: { code: string; message: string; details?: ErrorDetail[] };
}

export interface ErrorResponse {
  statusCode: number;
  body: ErrorEnvelope;
}

/** The subset of an Ajv error that Fastify attaches to a validation failure. */
interface ValidationIssue {
  instancePath?: string;
  message?: string;
  params?: Record<string, unknown>;
}

export function errorEnvelope(code: string, message: string, details?: ErrorDetail[]): ErrorEnvelope {
  return { error: { code, message, ...(details ? { details } : {}) } };
}

function fieldOf(issue: ValidationIssue, context: string): string {
  const segments = (issue.instancePath ?? '').split('/').filter((segment) => segment !== '');
  const extra = issue.params?.['missingProperty'] ?? issue.params?.['additionalProperty'];
  if (typeof extra === 'string') {
    segments.push(extra);
  }
  return segments.length > 0 ? segments.join('.') : context;
}

function validationIssues(error: unknown): { issues: ValidationIssue[]; context: string } | undefined {
  if (typeof error !== 'object' || error === null || !('validation' in error)) {
    return undefined;
  }
  const { validation, validationContext } = error as {
    validation: unknown;
    validationContext?: string;
  };
  if (!Array.isArray(validation)) {
    return undefined;
  }
  return { issues: validation as ValidationIssue[], context: validationContext ?? 'request' };
}

function clientStatus(error: unknown): number | undefined {
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}

/** Map any thrown value to the error envelope. Unknown faults reveal nothing. */
export function toErrorResponse(error: unknown): ErrorResponse {
  const validation = validationIssues(error);
  if (validation) {
    const details = validation.issues.map((issue) => ({
      field: fieldOf(issue, validation.context),
      message: issue.message ?? 'is invalid',
    }));
    return {
      statusCode: 400,
      body: errorEnvelope('VALIDATION_ERROR', 'The request breaks the contract.', details),
    };
  }
  const status = clientStatus(error);
  // Fastify answers 413 for a body over the limit and 415 for a body with no or an unknown content
  // type, and its router answers 414 for a path part over the length cap. The contract names none
  // of them, so each reads as an unreadable request (ADR-0030).
  if (status === 400 || status === 413 || status === 414 || status === 415) {
    return {
      statusCode: 400,
      body: errorEnvelope('VALIDATION_ERROR', 'The request cannot be read.'),
    };
  }
  if (status !== undefined) {
    return { statusCode: status, body: errorEnvelope('BAD_REQUEST', 'The request is not accepted.') };
  }
  return {
    statusCode: 500,
    body: errorEnvelope('INTERNAL_ERROR', 'An internal error occurred.'),
  };
}
