/** A provider-neutral tool definition: a JSON Schema for one FetchLayer operation. */
export interface ToolDefinition {
  /** e.g. "twitter_search", "google_maps_place_search". */
  name: string;
  /** Client property of the platform, e.g. "googleMaps". */
  platform: string;
  /** Method name on the platform, e.g. "placeSearch". */
  operation: string;
  description: string;
  /** JSON Schema (draft 2020-12 subset) of the request body. */
  parameters: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
    additionalProperties: false;
    [key: string]: unknown;
  };
}
