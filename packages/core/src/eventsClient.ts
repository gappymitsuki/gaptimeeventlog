import { GapEventType } from '@gappy/database';

/**
 * Input type for logging gap-time events
 */
export interface GapEventInput {
  sessionId: string;
  userId?: string;
  eventType: GapEventType | string;
  areaCode?: string;
  lat?: number;
  lng?: number;
  nationality?: string;
  language?: string;
  motiveTags?: string[];
  activityId?: string;
  activitySlotId?: string;
  reservationId?: string;
  uiContext?: Record<string, any>;
  recommendationRank?: number;
  timeToClickMs?: number;
}

/**
 * Response type from the event logging API
 */
export interface GapEventResponse {
  success: boolean;
  eventId?: string;
  error?: string;
}

/**
 * Configuration for the events client
 */
interface EventsClientConfig {
  apiUrl?: string;
  headers?: Record<string, string>;
  onError?: (error: Error) => void;
}

class EventsClient {
  private config: EventsClientConfig;

  constructor(config: EventsClientConfig = {}) {
    this.config = {
      apiUrl: config.apiUrl || process.env.NEXT_PUBLIC_API_URL || '',
      headers: config.headers || {},
      onError: config.onError || console.error,
    };
  }

  /**
   * Log a gap-time event
   *
   * @param event - The event data to log
   * @returns Promise with the response
   *
   * @example
   * ```ts
   * await eventsClient.logEvent({
   *   sessionId: 'session-123',
   *   userId: 'user-456',
   *   eventType: 'VIEW_ACTIVITY_DETAIL',
   *   areaCode: 'SHIBUYA',
   *   activityId: 'activity-789',
   *   recommendationRank: 2,
   * });
   * ```
   */
  async logEvent(event: GapEventInput): Promise<GapEventResponse> {
    try {
      const response = await fetch(`${this.config.apiUrl}/api/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.config.headers,
        },
        body: JSON.stringify(event),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.config.onError?.(error instanceof Error ? error : new Error(errorMessage));
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Log multiple events in batch
   * (Note: This would require implementing a batch endpoint in the API)
   *
   * @param events - Array of events to log
   * @returns Promise with array of responses
   */
  async logEvents(events: GapEventInput[]): Promise<GapEventResponse[]> {
    return Promise.all(events.map((event) => this.logEvent(event)));
  }

  /**
   * Update the configuration
   */
  configure(config: Partial<EventsClientConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

// Export a singleton instance
export const eventsClient = new EventsClient();

// Export the class for custom instances
export { EventsClient };

/**
 * Helper function to generate a session ID
 * You might want to persist this in localStorage or a cookie
 */
export function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
}

/**
 * Helper to get or create a session ID from localStorage
 */
export function getSessionId(): string {
  if (typeof window === 'undefined') {
    return generateSessionId();
  }

  const storageKey = 'gappy_session_id';
  let sessionId = localStorage.getItem(storageKey);

  if (!sessionId) {
    sessionId = generateSessionId();
    localStorage.setItem(storageKey, sessionId);
  }

  return sessionId;
}
