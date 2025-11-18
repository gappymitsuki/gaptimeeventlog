import { NextRequest, NextResponse } from 'next/server';
import { prisma, GapEventType, DeviceType } from '@gappy/database';
import { z } from 'zod';

/**
 * Error codes for structured error responses
 */
const ErrorCodes = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  INVALID_EVENT_TYPE: 'INVALID_EVENT_TYPE',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  DATABASE_ERROR: 'DATABASE_ERROR',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
} as const;

/**
 * Validation schema for incoming event data
 * Accepts eventType as string and validates it separately
 */
const GapEventInputSchema = z.object({
  sessionId: z.string().min(1, 'Session ID is required').max(255),
  userId: z.string().max(255).optional(),
  eventType: z.string().min(1, 'Event type is required'),
  areaCode: z.string().max(50).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  nationality: z.string().max(10).optional(),
  language: z.string().max(10).optional(),
  motiveTags: z.array(z.string().max(100)).max(20).optional(),
  activityId: z.string().max(255).optional(),
  activitySlotId: z.string().max(255).optional(),
  reservationId: z.string().max(255).optional(),
  uiContext: z.record(z.any()).optional(),
  recommendationRank: z.number().int().min(0).max(1000).optional(),
  timeToClickMs: z.number().int().min(0).max(3600000).optional(), // Max 1 hour
  // New fields
  deviceType: z.string().optional(),
  osFamily: z.string().max(50).optional(),
  referrer: z.string().max(255).optional(),
  partnerId: z.string().max(255).optional(),
});

/**
 * Parse Accept-Language header to get primary language
 * Example: "en-US,en;q=0.9,ja;q=0.8" -> "en"
 */
function parseAcceptLanguage(header: string | null): string | null {
  if (!header) return null;
  const primary = header.split(',')[0]?.split('-')[0]?.split(';')[0]?.trim();
  return primary || null;
}

/**
 * Normalize event type string to GapEventType enum
 */
function normalizeEventType(eventType: string): GapEventType {
  const normalized = eventType.toUpperCase().replace(/[- ]/g, '_');
  if (normalized in GapEventType) {
    return normalized as GapEventType;
  }
  throw new Error(`Invalid event type: ${eventType}`);
}

/**
 * Normalize device type string to DeviceType enum
 */
function normalizeDeviceType(deviceType?: string): DeviceType {
  if (!deviceType) return DeviceType.OTHER;
  const normalized = deviceType.toUpperCase();
  if (normalized in DeviceType) {
    return normalized as DeviceType;
  }
  return DeviceType.OTHER;
}

/**
 * Sanitize and limit uiContext size
 * Prevents huge JSON payloads
 */
function sanitizeUiContext(uiContext: Record<string, any> | undefined): Record<string, any> | null {
  if (!uiContext) return null;

  const jsonString = JSON.stringify(uiContext);
  const MAX_SIZE = 10000; // 10KB limit

  if (jsonString.length > MAX_SIZE) {
    // Truncate to safe size
    return {
      _truncated: true,
      _originalSize: jsonString.length,
      ...Object.fromEntries(
        Object.entries(uiContext).slice(0, 10) // Keep first 10 keys
      ),
    };
  }

  return uiContext;
}

/**
 * POST /api/events
 *
 * Ingests gap-time events into the database
 *
 * @param request - Next.js request object
 * @returns JSON response with success status
 */
export async function POST(request: NextRequest) {
  try {
    // Parse and validate request body
    const body = await request.json();
    const validatedData = GapEventInputSchema.parse(body);

    // Normalize event type (convert string to enum)
    let normalizedEventType: GapEventType;
    try {
      normalizedEventType = normalizeEventType(validatedData.eventType);
    } catch (err) {
      return NextResponse.json(
        {
          success: false,
          errorCode: ErrorCodes.INVALID_EVENT_TYPE,
          message: err instanceof Error ? err.message : 'Invalid event type',
          validTypes: Object.keys(GapEventType),
        },
        { status: 400 }
      );
    }

    // Default language from Accept-Language header if not provided
    const acceptLanguage = request.headers.get('accept-language');
    const defaultedLanguage = validatedData.language || parseAcceptLanguage(acceptLanguage);

    // Sanitize uiContext
    const sanitizedUiContext = sanitizeUiContext(validatedData.uiContext);

    // Limit referrer length
    const sanitizedReferrer = validatedData.referrer?.substring(0, 255) || null;

    // Normalize device type
    const normalizedDeviceType = normalizeDeviceType(validatedData.deviceType);

    // Prepare event data
    const eventData = {
      sessionId: validatedData.sessionId,
      userId: validatedData.userId || null,
      eventType: normalizedEventType,
      areaCode: validatedData.areaCode || null,
      lat: validatedData.lat || null,
      lng: validatedData.lng || null,
      nationality: validatedData.nationality || null,
      language: defaultedLanguage,
      motiveTags: validatedData.motiveTags || [],
      deviceType: normalizedDeviceType,
      osFamily: validatedData.osFamily || null,
      referrer: sanitizedReferrer,
      partnerId: validatedData.partnerId || null,
      activityId: validatedData.activityId || null,
      activitySlotId: validatedData.activitySlotId || null,
      reservationId: validatedData.reservationId || null,
      uiContext: sanitizedUiContext,
      recommendationRank: validatedData.recommendationRank || null,
      timeToClickMs: validatedData.timeToClickMs || null,
    };

    // Insert event into database
    const gapEvent = await prisma.gapEvent.create({
      data: eventData,
    });

    // Return success response
    return NextResponse.json(
      {
        success: true,
        eventId: gapEvent.id,
      },
      { status: 201 }
    );
  } catch (error) {
    // Handle validation errors
    if (error instanceof z.ZodError) {
      // Log error without PII (don't log the full body)
      console.error('[EventAPI] Validation failed:', {
        errorCount: error.errors.length,
        fields: error.errors.map((e) => e.path.join('.')),
      });

      return NextResponse.json(
        {
          success: false,
          errorCode: ErrorCodes.VALIDATION_FAILED,
          message: 'Validation failed',
          errors: error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          })),
        },
        { status: 400 }
      );
    }

    // Handle database errors
    if (error instanceof Error && error.message.includes('Prisma')) {
      console.error('[EventAPI] Database error:', {
        type: error.name,
        message: error.message.substring(0, 200), // Truncate long messages
      });

      return NextResponse.json(
        {
          success: false,
          errorCode: ErrorCodes.DATABASE_ERROR,
          message: 'Failed to save event',
        },
        { status: 500 }
      );
    }

    // Generic error handler
    console.error('[EventAPI] Unknown error:', {
      type: error instanceof Error ? error.name : 'unknown',
      message: error instanceof Error ? error.message.substring(0, 200) : 'Unknown error',
    });

    return NextResponse.json(
      {
        success: false,
        errorCode: ErrorCodes.UNKNOWN_ERROR,
        message: 'Internal server error',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/events
 *
 * Health check endpoint
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    message: 'Gap-time event logging API is running',
  });
}
