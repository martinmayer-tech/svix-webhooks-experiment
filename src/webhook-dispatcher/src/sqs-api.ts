import { DeleteMessageCommand, ReceiveMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import type { QueueApi, QueueMessage } from './consumer.js';

export interface QueueApiSettings {
  queueUrl: string;
  region: string;
  endpoint?: string;
  /** A test seam for the dummy key pair the fake expects. Without it the SDK default chain applies. */
  credentials?: { accessKeyId: string; secretAccessKey: string };
}

/** The SQS system attribute where AWS copies a `PutEvents` `TraceHeader` (ADR-0027). */
const TRACE_HEADER_ATTRIBUTE = 'AWSTraceHeader';

/** A receive may take the long poll plus this margin. A delete may take the margin alone (ADR-0041). */
const CALL_MARGIN_MS = 5000;

/**
 * Runs one SQS call with its own abort signal and a time limit, and races both. The race also ends
 * a stalled body and a stalled credential lookup, which the signal alone can miss (ADR-0041).
 * A `stop` signal ends the call early, and the rejection is then the signal's own reason.
 */
async function bounded<T>(
  call: (signal: AbortSignal) => Promise<T>,
  limitMs: number,
  limitMessage: string,
  stop?: AbortSignal,
): Promise<T> {
  stop?.throwIfAborted();
  const controller = new AbortController();
  let endCall: (error: unknown) => void = () => undefined;
  const ended = new Promise<never>((_resolve, reject) => {
    // The reject comes first, so the caller never sees the SDK's own abort error.
    endCall = (error) => {
      reject(error);
      controller.abort();
    };
  });
  const onStop = () => endCall(stop?.reason);
  const timer = setTimeout(() => endCall(new Error(limitMessage)), limitMs);
  stop?.addEventListener('abort', onStop, { once: true });
  try {
    return await Promise.race([call(controller.signal), ended]);
  } finally {
    clearTimeout(timer);
    stop?.removeEventListener('abort', onStop);
  }
}

/** Builds the SQS queue API. Credentials come from the SDK default chain. */
export function createQueueApi(settings: QueueApiSettings): QueueApi {
  const client = new SQSClient({
    region: settings.region,
    maxAttempts: 3,
    ...(settings.endpoint === undefined ? {} : { endpoint: settings.endpoint }),
    ...(settings.credentials === undefined ? {} : { credentials: settings.credentials }),
  });
  const queueUrl = settings.queueUrl;
  return {
    async receive(maxMessages, waitSeconds, stop) {
      const command = new ReceiveMessageCommand({
        QueueUrl: queueUrl,
        MaxNumberOfMessages: maxMessages,
        WaitTimeSeconds: waitSeconds,
        MessageSystemAttributeNames: [TRACE_HEADER_ATTRIBUTE],
      });
      const output = await bounded(
        (abortSignal) => client.send(command, { abortSignal }),
        waitSeconds * 1000 + CALL_MARGIN_MS,
        'The SQS receive call ran past its time limit.',
        stop,
      );
      const messages: QueueMessage[] = [];
      for (const message of output.Messages ?? []) {
        const { Body, MessageId, ReceiptHandle } = message;
        if (Body === undefined || MessageId === undefined || ReceiptHandle === undefined) continue;
        const traceHeader = message.Attributes?.[TRACE_HEADER_ATTRIBUTE];
        messages.push({
          messageId: MessageId,
          receiptHandle: ReceiptHandle,
          body: Body,
          ...(traceHeader === undefined ? {} : { traceHeader }),
        });
      }
      return messages;
    },
    async delete(receiptHandle) {
      const command = new DeleteMessageCommand({ QueueUrl: queueUrl, ReceiptHandle: receiptHandle });
      await bounded(
        (abortSignal) => client.send(command, { abortSignal }),
        CALL_MARGIN_MS,
        'The SQS delete call ran past its time limit.',
      );
    },
  };
}
