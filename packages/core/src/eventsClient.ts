import { GapEventType, DeviceType } from '@gappy/database';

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
  // New device fields
  deviceType?: DeviceType | string;
  osFamily?: string;
  // New attribution fields
  referrer?: string;
  partnerId?: string;
  // Activity context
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
  errorCode?: string;
  message?: string;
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

  // ========================================================================
  // Convenience Methods - Semantic event logging with sensible defaults
  // ========================================================================

  /**
   * Log VIEW_RECOMMENDATIONS event
   * Called when user views a list of activity recommendations
   *
   * @param params - Event parameters
   * @example
   * ```ts
   * await eventsClient.logViewRecommendations({
   *   areaCode: 'SHIBUYA',
   *   motiveTags: ['Local food', 'Hidden gems'],
   * });
   * ```
   */
  async logViewRecommendations(params: {
    sessionId?: string;
    userId?: string;
    areaCode?: string;
    lat?: number;
    lng?: number;
    nationality?: string;
    language?: string;
    motiveTags?: string[];
    deviceType?: DeviceType | string;
    osFamily?: string;
    referrer?: string;
    partnerId?: string;
    uiContext?: Record<string, any>;
  }): Promise<GapEventResponse> {
    return this.logEvent({
      sessionId: params.sessionId || getSessionId(),
      userId: params.userId,
      eventType: 'VIEW_RECOMMENDATIONS',
      areaCode: params.areaCode,
      lat: params.lat,
      lng: params.lng,
      nationality: params.nationality,
      language: params.language,
      motiveTags: params.motiveTags,
      deviceType: params.deviceType || detectDeviceType(),
      osFamily: params.osFamily || detectOsFamily() || undefined,
      referrer: params.referrer,
      partnerId: params.partnerId,
      uiContext: params.uiContext,
    });
  }

  /**
   * Log activity click/view event
   * Called when user clicks on an activity card to view details
   *
   * @param params - Event parameters
   * @example
   * ```ts
   * await eventsClient.logActivityClick({
   *   activityId: 'activity_123',
   *   recommendationRank: 2,
   *   timeToClickMs: 3500,
   * });
   * ```
   */
  async logActivityClick(params: {
    activityId: string;
    sessionId?: string;
    userId?: string;
    areaCode?: string;
    recommendationRank?: number;
    timeToClickMs?: number;
    deviceType?: DeviceType | string;
    osFamily?: string;
    uiContext?: Record<string, any>;
  }): Promise<GapEventResponse> {
    return this.logEvent({
      sessionId: params.sessionId || getSessionId(),
      userId: params.userId,
      eventType: 'VIEW_ACTIVITY_DETAIL',
      activityId: params.activityId,
      areaCode: params.areaCode,
      recommendationRank: params.recommendationRank,
      timeToClickMs: params.timeToClickMs,
      deviceType: params.deviceType || detectDeviceType(),
      osFamily: params.osFamily || detectOsFamily() || undefined,
      uiContext: params.uiContext,
    });
  }

  /**
   * Log booking initiation (CLICK_BOOK)
   * Called when user clicks the "Book" button
   *
   * @param params - Event parameters
   * @example
   * ```ts
   * await eventsClient.logBookingClick({
   *   activityId: 'activity_123',
   *   activitySlotId: 'slot_456',
   * });
   * ```
   */
  async logBookingClick(params: {
    activityId: string;
    activitySlotId?: string;
    sessionId?: string;
    userId?: string;
    areaCode?: string;
    recommendationRank?: number;
    deviceType?: DeviceType | string;
    osFamily?: string;
    uiContext?: Record<string, any>;
  }): Promise<GapEventResponse> {
    return this.logEvent({
      sessionId: params.sessionId || getSessionId(),
      userId: params.userId,
      eventType: 'CLICK_BOOK',
      activityId: params.activityId,
      activitySlotId: params.activitySlotId,
      areaCode: params.areaCode,
      recommendationRank: params.recommendationRank,
      deviceType: params.deviceType || detectDeviceType(),
      osFamily: params.osFamily || detectOsFamily() || undefined,
      uiContext: params.uiContext,
    });
  }

  /**
   * Log completed booking
   * Called after successful reservation creation
   *
   * @param params - Event parameters
   * @example
   * ```ts
   * await eventsClient.logCompleteBooking({
   *   reservationId: 'res_789',
   *   activityId: 'activity_123',
   *   activitySlotId: 'slot_456',
   * });
   * ```
   */
  async logCompleteBooking(params: {
    reservationId: string;
    activityId: string;
    activitySlotId: string;
    sessionId?: string;
    userId?: string;
    areaCode?: string;
    partnerId?: string; // Attribution credit
    deviceType?: DeviceType | string;
    osFamily?: string;
    uiContext?: Record<string, any>;
  }): Promise<GapEventResponse> {
    return this.logEvent({
      sessionId: params.sessionId || getSessionId(),
      userId: params.userId,
      eventType: 'COMPLETE_BOOKING',
      reservationId: params.reservationId,
      activityId: params.activityId,
      activitySlotId: params.activitySlotId,
      areaCode: params.areaCode,
      partnerId: params.partnerId,
      deviceType: params.deviceType || detectDeviceType(),
      osFamily: params.osFamily || detectOsFamily() || undefined,
      uiContext: params.uiContext,
    });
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

// In-memory fallback for SSR or when localStorage is unavailable
let inMemorySessionId: string | null = null;

/**
 * Helper to get or create a session ID from localStorage
 * Falls back to in-memory storage during SSR or when localStorage is unavailable
 */
export function getSessionId(): string {
  // SSR or no window object
  if (typeof window === 'undefined') {
    if (!inMemorySessionId) {
      inMemorySessionId = generateSessionId();
    }
    return inMemorySessionId;
  }

  const storageKey = 'gappy_session_id';

  try {
    let sessionId = localStorage.getItem(storageKey);

    if (!sessionId) {
      sessionId = generateSessionId();
      localStorage.setItem(storageKey, sessionId);
    }

    return sessionId;
  } catch (error) {
    // localStorage might be unavailable (private browsing, disabled, etc.)
    console.warn('localStorage unavailable, using in-memory session:', error);
    if (!inMemorySessionId) {
      inMemorySessionId = generateSessionId();
    }
    return inMemorySessionId;
  }
}

/**
 * Detect device type from user agent
 */
export function detectDeviceType(): DeviceType | 'MOBILE' | 'DESKTOP' | 'TABLET' | 'OTHER' {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'OTHER';
  }

  const ua = navigator.userAgent;

  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    return 'TABLET';
  }
  if (/Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(ua)) {
    return 'MOBILE';
  }
  return 'DESKTOP';
}

/**
 * Detect OS family from user agent
 */
export function detectOsFamily(): string | null {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return null;
  }

  const ua = navigator.userAgent;

  if (/iPhone|iPad|iPod/.test(ua)) return 'iOS';
  if (/Android/.test(ua)) return 'Android';
  if (/Windows/.test(ua)) return 'Windows';
  if (/Mac OS X/.test(ua)) return 'macOS';
  if (/Linux/.test(ua)) return 'Linux';

  return null;
}
