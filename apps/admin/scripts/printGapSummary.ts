#!/usr/bin/env tsx

/**
 * Gap-time Analytics Summary Script
 *
 * Prints a concise summary of gap-time event analytics to the console.
 * Useful for quick checks, sales reports, or debugging.
 *
 * Usage:
 *   pnpm analytics:summary
 *   pnpm analytics:summary --days=30
 */

import { prisma } from '@gappy/database';

// Parse command-line arguments
const args = process.argv.slice(2);
const daysArg = args.find((arg) => arg.startsWith('--days='));
const days = daysArg ? parseInt(daysArg.split('=')[1], 10) : 7;

async function printGapSummary() {
  console.log('\n========================================');
  console.log('📊 GAP-TIME EVENT ANALYTICS SUMMARY');
  console.log('========================================\n');

  const now = new Date();
  const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  console.log(`📅 Date Range: ${startDate.toLocaleDateString()} to ${now.toLocaleDateString()}`);
  console.log(`⏱️  Period: Last ${days} days\n`);

  // ============================================================================
  // 1. TOP-LEVEL METRICS
  // ============================================================================

  console.log('🎯 TOP-LEVEL METRICS\n');

  const [
    totalSessions,
    viewRecommendations,
    clickBook,
    completeBooking,
  ] = await Promise.all([
    // Total unique sessions
    prisma.gapEvent.findMany({
      where: { createdAt: { gte: startDate } },
      select: { sessionId: true },
      distinct: ['sessionId'],
    }).then((sessions) => sessions.length),

    // VIEW_RECOMMENDATIONS events
    prisma.gapEvent.count({
      where: {
        eventType: 'VIEW_RECOMMENDATIONS',
        createdAt: { gte: startDate },
      },
    }),

    // CLICK_BOOK events
    prisma.gapEvent.count({
      where: {
        eventType: 'CLICK_BOOK',
        createdAt: { gte: startDate },
      },
    }),

    // COMPLETE_BOOKING events
    prisma.gapEvent.count({
      where: {
        eventType: 'COMPLETE_BOOKING',
        createdAt: { gte: startDate },
      },
    }),
  ]);

  const viewToClickRate = viewRecommendations > 0
    ? ((clickBook / viewRecommendations) * 100).toFixed(2)
    : '0.00';
  const clickToCompleteRate = clickBook > 0
    ? ((completeBooking / clickBook) * 100).toFixed(2)
    : '0.00';

  console.log(`  Total Sessions:           ${totalSessions.toLocaleString()}`);
  console.log(`  VIEW_RECOMMENDATIONS:     ${viewRecommendations.toLocaleString()}`);
  console.log(`  CLICK_BOOK:               ${clickBook.toLocaleString()}`);
  console.log(`  COMPLETE_BOOKING:         ${completeBooking.toLocaleString()}`);
  console.log(`  View → Click Rate:        ${viewToClickRate}%`);
  console.log(`  Click → Complete Rate:    ${clickToCompleteRate}%`);
  console.log();

  // ============================================================================
  // 2. TOP 5 AREAS BY CLICKS
  // ============================================================================

  console.log('🗺️  TOP 5 AREAS (by Click Book)\n');

  const areaEvents = await prisma.gapEvent.findMany({
    where: {
      createdAt: { gte: startDate },
      areaCode: { not: null },
      eventType: { in: ['CLICK_BOOK', 'COMPLETE_BOOKING'] },
    },
    select: {
      areaCode: true,
      eventType: true,
    },
  });

  const areaStats = areaEvents.reduce((acc, event) => {
    const area = event.areaCode!;
    if (!acc[area]) {
      acc[area] = { clicks: 0, completions: 0 };
    }
    if (event.eventType === 'CLICK_BOOK') {
      acc[area].clicks++;
    } else if (event.eventType === 'COMPLETE_BOOKING') {
      acc[area].completions++;
    }
    return acc;
  }, {} as Record<string, { clicks: number; completions: number }>);

  const topAreas = Object.entries(areaStats)
    .map(([area, stats]) => ({
      area,
      clicks: stats.clicks,
      completions: stats.completions,
      conversionRate: stats.clicks > 0 ? ((stats.completions / stats.clicks) * 100).toFixed(1) : '0.0',
    }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 5);

  if (topAreas.length === 0) {
    console.log('  No area data available\n');
  } else {
    topAreas.forEach((area, index) => {
      console.log(`  ${index + 1}. ${area.area.padEnd(15)} - ${area.clicks} clicks, ${area.completions} completions (${area.conversionRate}%)`);
    });
    console.log();
  }

  // ============================================================================
  // 3. TOP 5 ACTIVITIES BY CLICKS
  // ============================================================================

  console.log('⭐ TOP 5 ACTIVITIES (by Click Book)\n');

  const activityEvents = await prisma.gapEvent.findMany({
    where: {
      createdAt: { gte: startDate },
      activityId: { not: null },
      eventType: { in: ['CLICK_BOOK', 'COMPLETE_BOOKING'] },
    },
    select: {
      activityId: true,
      eventType: true,
      activity: {
        select: {
          title: true,
          partner: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  const activityStats = activityEvents.reduce((acc, event) => {
    const id = event.activityId!;
    if (!acc[id]) {
      acc[id] = {
        title: event.activity?.title || 'Unknown',
        partner: event.activity?.partner?.name || 'N/A',
        clicks: 0,
        completions: 0,
      };
    }
    if (event.eventType === 'CLICK_BOOK') {
      acc[id].clicks++;
    } else if (event.eventType === 'COMPLETE_BOOKING') {
      acc[id].completions++;
    }
    return acc;
  }, {} as Record<string, { title: string; partner: string; clicks: number; completions: number }>);

  const topActivities = Object.entries(activityStats)
    .map(([id, stats]) => ({
      id,
      title: stats.title,
      partner: stats.partner,
      clicks: stats.clicks,
      completions: stats.completions,
      conversionRate: stats.clicks > 0 ? ((stats.completions / stats.clicks) * 100).toFixed(1) : '0.0',
    }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 5);

  if (topActivities.length === 0) {
    console.log('  No activity data available\n');
  } else {
    topActivities.forEach((activity, index) => {
      const truncatedTitle = activity.title.length > 40
        ? activity.title.substring(0, 37) + '...'
        : activity.title;
      console.log(`  ${index + 1}. ${truncatedTitle}`);
      console.log(`     Partner: ${activity.partner} | Clicks: ${activity.clicks} | Completions: ${activity.completions} | Conv: ${activity.conversionRate}%`);
    });
    console.log();
  }

  // ============================================================================
  // 4. DEVICE BREAKDOWN
  // ============================================================================

  console.log('📱 DEVICE BREAKDOWN\n');

  const deviceEvents = await prisma.gapEvent.groupBy({
    by: ['deviceType'],
    where: { createdAt: { gte: startDate } },
    _count: { id: true },
  });

  const totalDeviceEvents = deviceEvents.reduce((sum, d) => sum + d._count.id, 0);

  if (totalDeviceEvents === 0) {
    console.log('  No device data available\n');
  } else {
    deviceEvents
      .sort((a, b) => b._count.id - a._count.id)
      .forEach((device) => {
        const percentage = ((device._count.id / totalDeviceEvents) * 100).toFixed(1);
        console.log(`  ${device.deviceType.padEnd(10)} - ${device._count.id.toLocaleString()} events (${percentage}%)`);
      });
    console.log();
  }

  // ============================================================================
  // 5. NATIONALITY BREAKDOWN (Top 5)
  // ============================================================================

  console.log('🌍 TOP 5 NATIONALITIES\n');

  const nationalityEvents = await prisma.gapEvent.groupBy({
    by: ['nationality'],
    where: {
      createdAt: { gte: startDate },
      nationality: { not: null },
    },
    _count: { id: true },
  });

  const topNationalities = nationalityEvents
    .sort((a, b) => b._count.id - a._count.id)
    .slice(0, 5);

  if (topNationalities.length === 0) {
    console.log('  No nationality data available\n');
  } else {
    topNationalities.forEach((nat, index) => {
      console.log(`  ${index + 1}. ${nat.nationality?.padEnd(5)} - ${nat._count.id.toLocaleString()} events`);
    });
    console.log();
  }

  console.log('========================================\n');

  await prisma.$disconnect();
}

// Run the script
printGapSummary().catch((error) => {
  console.error('❌ Error generating summary:', error);
  process.exit(1);
});
