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
    async receive(maxMessages, waitSeconds) {
      const output = await client.send(
        new ReceiveMessageCommand({
          QueueUrl: queueUrl,
          MaxNumberOfMessages: maxMessages,
          WaitTimeSeconds: waitSeconds,
          MessageSystemAttributeNames: [TRACE_HEADER_ATTRIBUTE],
        }),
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
      await client.send(new DeleteMessageCommand({ QueueUrl: queueUrl, ReceiptHandle: receiptHandle }));
    },
  };
}
