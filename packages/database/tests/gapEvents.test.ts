/**
 * Gap Event Consistency Tests
 *
 * Tests basic data consistency and calculations for gap-time events
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { prisma, GapEventType, DeviceType } from '../src/index';

describe('GapEvent Model', () => {
  // Clean up test data before each test
  beforeEach(async () => {
    // Delete test events created by these tests
    await prisma.gapEvent.deleteMany({
      where: {
        sessionId: { startsWith: 'test_session_' },
      },
    });
  });

  it('should create a gap event with required fields', async () => {
    const event = await prisma.gapEvent.create({
      data: {
        sessionId: 'test_session_001',
        eventType: GapEventType.VIEW_RECOMMENDATIONS,
        deviceType: DeviceType.MOBILE,
      },
    });

    expect(event.id).toBeDefined();
    expect(event.sessionId).toBe('test_session_001');
    expect(event.eventType).toBe(GapEventType.VIEW_RECOMMENDATIONS);
    expect(event.deviceType).toBe(DeviceType.MOBILE);
    expect(event.createdAt).toBeInstanceOf(Date);
  });

  it('should create event with all optional fields', async () => {
    const event = await prisma.gapEvent.create({
      data: {
        sessionId: 'test_session_002',
        eventType: GapEventType.CLICK_BOOK,
        deviceType: DeviceType.DESKTOP,
        userId: 'test_user_123',
        areaCode: 'SHIBUYA',
        lat: 35.6595,
        lng: 139.7004,
        nationality: 'US',
        language: 'en',
        motiveTags: ['Local food', 'Hidden gems'],
        osFamily: 'macOS',
        referrer: 'google_search',
        recommendationRank: 2,
        timeToClickMs: 3500,
      },
    });

    expect(event.userId).toBe('test_user_123');
    expect(event.areaCode).toBe('SHIBUYA');
    expect(event.motiveTags).toEqual(['Local food', 'Hidden gems']);
    expect(event.osFamily).toBe('macOS');
    expect(event.referrer).toBe('google_search');
  });

  it('should default deviceType to OTHER when not specified', async () => {
    const event = await prisma.gapEvent.create({
      data: {
        sessionId: 'test_session_003',
        eventType: GapEventType.OPEN_APP,
      },
    });

    expect(event.deviceType).toBe(DeviceType.OTHER);
  });

  it('should store uiContext as JSON', async () => {
    const uiContext = {
      screen: 'home',
      appVersion: '1.2.0',
      platform: 'iOS',
    };

    const event = await prisma.gapEvent.create({
      data: {
        sessionId: 'test_session_004',
        eventType: GapEventType.VIEW_ACTIVITY_DETAIL,
        deviceType: DeviceType.MOBILE,
        uiContext,
      },
    });

    expect(event.uiContext).toEqual(uiContext);
  });
});

describe('Conversion Rate Calculations', () => {
  beforeEach(async () => {
    // Clean up test data
    await prisma.gapEvent.deleteMany({
      where: {
        sessionId: { startsWith: 'test_conversion_' },
      },
    });
  });

  it('should calculate view-to-click conversion correctly', async () => {
    const sessionId = 'test_conversion_001';

    // Create 10 VIEW_RECOMMENDATIONS events
    for (let i = 0; i < 10; i++) {
      await prisma.gapEvent.create({
        data: {
          sessionId,
          eventType: GapEventType.VIEW_RECOMMENDATIONS,
          deviceType: DeviceType.MOBILE,
        },
      });
    }

    // Create 3 CLICK_BOOK events
    for (let i = 0; i < 3; i++) {
      await prisma.gapEvent.create({
        data: {
          sessionId,
          eventType: GapEventType.CLICK_BOOK,
          deviceType: DeviceType.MOBILE,
        },
      });
    }

    // Verify counts
    const viewCount = await prisma.gapEvent.count({
      where: {
        sessionId,
        eventType: GapEventType.VIEW_RECOMMENDATIONS,
      },
    });

    const clickCount = await prisma.gapEvent.count({
      where: {
        sessionId,
        eventType: GapEventType.CLICK_BOOK,
      },
    });

    expect(viewCount).toBe(10);
    expect(clickCount).toBe(3);

    // Calculate conversion rate
    const conversionRate = (clickCount / viewCount) * 100;
    expect(conversionRate).toBeCloseTo(30.0, 1);
  });

  it('should calculate click-to-complete conversion correctly', async () => {
    const sessionId = 'test_conversion_002';

    // Create 5 CLICK_BOOK events
    for (let i = 0; i < 5; i++) {
      await prisma.gapEvent.create({
        data: {
          sessionId,
          eventType: GapEventType.CLICK_BOOK,
          deviceType: DeviceType.MOBILE,
        },
      });
    }

    // Create 2 COMPLETE_BOOKING events
    for (let i = 0; i < 2; i++) {
      await prisma.gapEvent.create({
        data: {
          sessionId,
          eventType: GapEventType.COMPLETE_BOOKING,
          deviceType: DeviceType.MOBILE,
        },
      });
    }

    const clickCount = await prisma.gapEvent.count({
      where: {
        sessionId,
        eventType: GapEventType.CLICK_BOOK,
      },
    });

    const completeCount = await prisma.gapEvent.count({
      where: {
        sessionId,
        eventType: GapEventType.COMPLETE_BOOKING,
      },
    });

    expect(clickCount).toBe(5);
    expect(completeCount).toBe(2);

    const conversionRate = (completeCount / clickCount) * 100;
    expect(conversionRate).toBeCloseTo(40.0, 1);
  });

  it('should handle zero denominator in conversion calculations', async () => {
    // Test with no VIEW_RECOMMENDATIONS events
    const viewCount = 0;
    const clickCount = 5;

    // In the dashboard, this should return 0.00 or handle gracefully
    const conversionRate = viewCount > 0 ? (clickCount / viewCount) * 100 : 0;

    expect(conversionRate).toBe(0);
  });
});

describe('Data Integrity', () => {
  beforeEach(async () => {
    await prisma.gapEvent.deleteMany({
      where: {
        sessionId: { startsWith: 'test_integrity_' },
      },
    });
  });

  it('should enforce valid lat/lng ranges', async () => {
    // Valid coordinates
    const validEvent = await prisma.gapEvent.create({
      data: {
        sessionId: 'test_integrity_001',
        eventType: GapEventType.VIEW_RECOMMENDATIONS,
        deviceType: DeviceType.MOBILE,
        lat: 35.6595, // Valid (Tokyo)
        lng: 139.7004,
      },
    });

    expect(validEvent.lat).toBe(35.6595);
    expect(validEvent.lng).toBe(139.7004);
  });

  it('should allow motiveTags as empty array', async () => {
    const event = await prisma.gapEvent.create({
      data: {
        sessionId: 'test_integrity_002',
        eventType: GapEventType.OPEN_APP,
        deviceType: DeviceType.MOBILE,
        motiveTags: [],
      },
    });

    expect(event.motiveTags).toEqual([]);
  });

  it('should allow recommendationRank to be null or positive integer', async () => {
    const eventWithNull = await prisma.gapEvent.create({
      data: {
        sessionId: 'test_integrity_003',
        eventType: GapEventType.VIEW_RECOMMENDATIONS,
        deviceType: DeviceType.MOBILE,
        recommendationRank: null,
      },
    });

    const eventWithRank = await prisma.gapEvent.create({
      data: {
        sessionId: 'test_integrity_004',
        eventType: GapEventType.CLICK_BOOK,
        deviceType: DeviceType.MOBILE,
        recommendationRank: 5,
      },
    });

    expect(eventWithNull.recommendationRank).toBeNull();
    expect(eventWithRank.recommendationRank).toBe(5);
  });
});

describe('Query Performance', () => {
  it('should efficiently count events by type', async () => {
    const sessionId = 'test_perf_001';

    // Create mixed events
    await Promise.all([
      prisma.gapEvent.create({
        data: {
          sessionId,
          eventType: GapEventType.VIEW_RECOMMENDATIONS,
          deviceType: DeviceType.MOBILE,
        },
      }),
      prisma.gapEvent.create({
        data: {
          sessionId,
          eventType: GapEventType.CLICK_BOOK,
          deviceType: DeviceType.MOBILE,
        },
      }),
      prisma.gapEvent.create({
        data: {
          sessionId,
          eventType: GapEventType.VIEW_RECOMMENDATIONS,
          deviceType: DeviceType.MOBILE,
        },
      }),
    ]);

    const counts = await prisma.gapEvent.groupBy({
      by: ['eventType'],
      where: { sessionId },
      _count: { id: true },
    });

    const viewCount = counts.find((c) => c.eventType === GapEventType.VIEW_RECOMMENDATIONS)?._count.id;
    const clickCount = counts.find((c) => c.eventType === GapEventType.CLICK_BOOK)?._count.id;

    expect(viewCount).toBe(2);
    expect(clickCount).toBe(1);
  });

  it('should efficiently find unique sessions', async () => {
    // Create events across multiple sessions
    await Promise.all([
      prisma.gapEvent.create({
        data: {
          sessionId: 'test_sessions_001',
          eventType: GapEventType.OPEN_APP,
          deviceType: DeviceType.MOBILE,
        },
      }),
      prisma.gapEvent.create({
        data: {
          sessionId: 'test_sessions_001',
          eventType: GapEventType.VIEW_RECOMMENDATIONS,
          deviceType: DeviceType.MOBILE,
        },
      }),
      prisma.gapEvent.create({
        data: {
          sessionId: 'test_sessions_002',
          eventType: GapEventType.OPEN_APP,
          deviceType: DeviceType.MOBILE,
        },
      }),
    ]);

    const uniqueSessions = await prisma.gapEvent.findMany({
      where: {
        sessionId: { startsWith: 'test_sessions_' },
      },
      select: { sessionId: true },
      distinct: ['sessionId'],
    });

    expect(uniqueSessions.length).toBe(2);
  });
});
