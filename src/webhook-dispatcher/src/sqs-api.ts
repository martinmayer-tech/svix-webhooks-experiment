import { DeleteMessageCommand, ReceiveMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import type { QueueApi, QueueMessage } from './consumer.js';

export interface QueueApiSettings {
  queueUrl: string;
  region: string;
  endpoint?: string;
}

/** Builds the SQS queue API. Credentials come from the SDK default chain. */
export function createQueueApi(settings: QueueApiSettings): QueueApi {
  const client = new SQSClient({
    region: settings.region,
    maxAttempts: 3,
    ...(settings.endpoint === undefined ? {} : { endpoint: settings.endpoint }),
  });
  const queueUrl = settings.queueUrl;
  return {
    async receive(maxMessages, waitSeconds) {
      const output = await client.send(
        new ReceiveMessageCommand({ QueueUrl: queueUrl, MaxNumberOfMessages: maxMessages, WaitTimeSeconds: waitSeconds }),
      );
      const messages: QueueMessage[] = [];
      for (const message of output.Messages ?? []) {
        const { Body, MessageId, ReceiptHandle } = message;
        if (Body === undefined || MessageId === undefined || ReceiptHandle === undefined) continue;
        messages.push({ messageId: MessageId, receiptHandle: ReceiptHandle, body: Body });
      }
      return messages;
    },
    async delete(receiptHandle) {
      await client.send(new DeleteMessageCommand({ QueueUrl: queueUrl, ReceiptHandle: receiptHandle }));
    },
  };
}
