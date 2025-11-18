import { NextRequest, NextResponse } from 'next/server';
import { prisma, GapEventType } from '@gappy/database';
import { z } from 'zod';

/**
 * Validation schema for incoming event data
 */
const GapEventInputSchema = z.object({
  sessionId: z.string().min(1, 'Session ID is required'),
  userId: z.string().optional(),
  eventType: z.nativeEnum(GapEventType),
  areaCode: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  nationality: z.string().optional(),
  language: z.string().optional(),
  motiveTags: z.array(z.string()).optional(),
  activityId: z.string().optional(),
  activitySlotId: z.string().optional(),
  reservationId: z.string().optional(),
  uiContext: z.record(z.any()).optional(),
  recommendationRank: z.number().int().optional(),
  timeToClickMs: z.number().int().optional(),
});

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

    // Normalize the data
    const eventData = {
      sessionId: validatedData.sessionId,
      userId: validatedData.userId || null,
      eventType: validatedData.eventType,
      areaCode: validatedData.areaCode || null,
      lat: validatedData.lat || null,
      lng: validatedData.lng || null,
      nationality: validatedData.nationality || null,
      language: validatedData.language || null,
      motiveTags: validatedData.motiveTags || [],
      activityId: validatedData.activityId || null,
      activitySlotId: validatedData.activitySlotId || null,
      reservationId: validatedData.reservationId || null,
      uiContext: validatedData.uiContext || null,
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
      return NextResponse.json(
        {
          success: false,
          error: 'Validation failed',
          details: error.errors,
        },
        { status: 400 }
      );
    }

    // Handle database errors
    console.error('Error creating gap event:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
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
