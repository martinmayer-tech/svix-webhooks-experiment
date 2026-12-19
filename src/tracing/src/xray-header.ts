import { ROOT_CONTEXT, trace, type SpanContext, type TextMapGetter, type TextMapSetter } from '@opentelemetry/api';
import { AWSXRAY_TRACE_ID_HEADER, AWSXRayPropagator } from '@opentelemetry/propagator-aws-xray';

type Carrier = Record<string, string>;

const propagator = new AWSXRayPropagator();

const setter: TextMapSetter<Carrier> = {
  set: (carrier, key, value) => {
    carrier[key] = value;
  },
};

const getter: TextMapGetter<Carrier> = {
  keys: (carrier) => Object.keys(carrier),
  get: (carrier, key) => carrier[key],
};

/**
 * Writes the X-Ray trace header for a span context, as
 * `Root=1-{8 hex}-{24 hex};Parent={16 hex};Sampled=1`. `Sampled` follows the span's sampled flag.
 *
 * @param spanContext the span to name as the parent, such as a publish span.
 * @returns the header text, or an empty string for an invalid span context.
 */
export function toXrayHeader(spanContext: SpanContext): string {
  const carrier: Carrier = {};
  propagator.inject(trace.setSpanContext(ROOT_CONTEXT, spanContext), carrier, setter);
  return carrier[AWSXRAY_TRACE_ID_HEADER] ?? '';
}

/**
 * Reads an X-Ray trace header, such as the SQS `AWSTraceHeader` attribute.
 *
 * @param text the header text, or undefined when the message carries none.
 * @returns a remote span context, or undefined for a missing or malformed header.
 */
export function fromXrayHeader(text: string | undefined): SpanContext | undefined {
  if (text === undefined || text === '') return undefined;
  const context = propagator.extract(ROOT_CONTEXT, { [AWSXRAY_TRACE_ID_HEADER]: text }, getter);
  return trace.getSpanContext(context);
}
