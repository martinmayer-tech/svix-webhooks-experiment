export interface PartnerApp {
  id: string;
  name: string;
  createdAt: Date;
  metadata: Record<string, string>;
}

export interface EndpointRecord {
  id: string;
  url: string;
  description: string;
  eventTypes: string[];
  metadata: Record<string, string>;
  /** A disabled endpoint receives no deliveries. */
  disabled: boolean;
  createdAt: Date;
}

/** One try of Svix to deliver one message to one endpoint. */
export interface AttemptRecord {
  id: string;
  messageId: string;
  /** The Svix status: 0 success, 1 pending, 2 fail, and 3 sending. */
  status: number;
  /** 0 when no HTTP reply came. */
  statusCode: number;
  response: string;
  durationMs: number;
  /** True when somebody asked for the attempt. False for the schedule of Svix. */
  manual: boolean;
  createdAt: Date;
}

export interface AttemptPage {
  attempts: AttemptRecord[];
  /** The cursor of the next page. Absent on the last one. */
  next?: string;
}

export interface MessageRecord {
  eventType: string;
  /** The event id that the dispatcher set. A test event has none. */
  eventId?: string;
}

/** The fields of an endpoint that change. An absent one stays as it is. */
export interface EndpointUpdate {
  url?: string;
  description?: string;
  /** Empty means every event type. */
  eventTypes?: string[];
  metadata?: Record<string, string>;
  disabled?: boolean;
}

/** Svix makes at most ten new secrets for one endpoint in 24 hours. */
export type Rotation = { limited: false; key: string } | { limited: true };

/** The Svix operations the portal needs. The app depends on this port, never on the SDK. */
export interface PortalSvix {
  /** `uid` is a new random value per create. `deleteApplication` takes it in place of the id (ADR-0042). */
  createApplication(name: string, metadata: Record<string, string>, uid: string): Promise<PartnerApp>;
  /** Resolves to undefined when Svix answers 404. */
  getApplication(appId: string): Promise<PartnerApp | undefined>;
  /** Reads every page. */
  listApplications(): Promise<PartnerApp[]>;
  setApplicationMetadata(appId: string, metadata: Record<string, string>): Promise<void>;
  /** Takes the Svix id or the create `uid`. Resolves to false when Svix answers 404. */
  deleteApplication(appIdOrUid: string): Promise<boolean>;
  /** `uid` is a new random value per create. `deleteEndpoint` takes it in place of the id (ADR-0042). */
  createEndpoint(
    appId: string,
    input: {
      url: string;
      description: string;
      eventTypes: string[];
      metadata: Record<string, string>;
      /** A disabled endpoint receives no deliveries. */
      disabled: boolean;
    },
    uid: string,
  ): Promise<EndpointRecord>;
  /** Reads every page. */
  listEndpoints(appId: string): Promise<EndpointRecord[]>;
  /** Resolves to undefined when Svix answers 404. */
  getEndpoint(appId: string, endpointId: string): Promise<EndpointRecord | undefined>;
  setEndpointMetadata(appId: string, endpointId: string, metadata: Record<string, string>): Promise<void>;
  /** Replaces every header. An empty object clears them. */
  setEndpointHeaders(appId: string, endpointId: string, headers: Record<string, string>): Promise<void>;
  setEndpointDisabled(appId: string, endpointId: string, disabled: boolean): Promise<void>;
  /** Takes the Svix id or the create `uid`. Resolves to false when Svix answers 404. */
  deleteEndpoint(appId: string, endpointIdOrUid: string): Promise<boolean>;
  /** Resolves to undefined when Svix answers 404. */
  getEndpointSecret(appId: string, endpointId: string): Promise<string | undefined>;
  /** Changes the given fields in one call. Resolves to undefined when Svix answers 404. */
  updateEndpoint(appId: string, endpointId: string, change: EndpointUpdate): Promise<EndpointRecord | undefined>;
  /** Makes a new signing secret. The old one signs for 24 hours more. Resolves to undefined when Svix answers 404. */
  rotateEndpointSecret(appId: string, endpointId: string): Promise<Rotation | undefined>;
  /** Names each stored header, with no value. Resolves to undefined when Svix answers 404. */
  getEndpointHeaderNames(appId: string, endpointId: string): Promise<string[] | undefined>;
  /** Reads one page, newest first. Resolves to undefined when Svix answers 404. */
  listAttempts(
    appId: string,
    endpointId: string,
    query: { limit: number; cursor?: string; status?: number },
  ): Promise<AttemptPage | undefined>;
  /** Reads a message with no payload. Resolves to undefined when Svix answers 404. */
  getMessage(appId: string, messageId: string): Promise<MessageRecord | undefined>;
  /** Sends one message to one endpoint again. Resolves to false when Svix answers 404. */
  resendMessage(appId: string, messageId: string, endpointId: string): Promise<boolean>;
  /** Sends each message again whose last attempt failed since the date. Resolves to false when Svix answers 404. */
  recoverFailed(appId: string, endpointId: string, since: Date): Promise<boolean>;
  /** Sends the example of the event schema to one endpoint, and gives the message id. Undefined on a Svix 404. */
  sendExample(appId: string, endpointId: string, eventType: string): Promise<string | undefined>;
}
