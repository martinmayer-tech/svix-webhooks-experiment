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
  createdAt: Date;
}

/** The Svix operations the portal needs. The app depends on this port, never on the SDK. */
export interface PortalSvix {
  createApplication(name: string, metadata: Record<string, string>): Promise<PartnerApp>;
  /** Resolves to undefined when Svix answers 404. */
  getApplication(appId: string): Promise<PartnerApp | undefined>;
  /** Reads every page. */
  listApplications(): Promise<PartnerApp[]>;
  setApplicationMetadata(appId: string, metadata: Record<string, string>): Promise<void>;
  /** Resolves to false when Svix answers 404. */
  deleteApplication(appId: string): Promise<boolean>;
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
  ): Promise<EndpointRecord>;
  /** Reads every page. */
  listEndpoints(appId: string): Promise<EndpointRecord[]>;
  /** Resolves to undefined when Svix answers 404. */
  getEndpoint(appId: string, endpointId: string): Promise<EndpointRecord | undefined>;
  setEndpointMetadata(appId: string, endpointId: string, metadata: Record<string, string>): Promise<void>;
  /** Replaces every header. An empty object clears them. */
  setEndpointHeaders(appId: string, endpointId: string, headers: Record<string, string>): Promise<void>;
  setEndpointDisabled(appId: string, endpointId: string, disabled: boolean): Promise<void>;
  /** Resolves to false when Svix answers 404. */
  deleteEndpoint(appId: string, endpointId: string): Promise<boolean>;
  /** Resolves to undefined when Svix answers 404. */
  getEndpointSecret(appId: string, endpointId: string): Promise<string | undefined>;
}
