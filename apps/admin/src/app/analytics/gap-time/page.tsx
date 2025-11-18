import { prisma } from '@gappy/database';
import { KpiCard, DataTable } from '@gappy/ui';
import { TimeOfDayChart } from '@/components/TimeOfDayChart';

/**
 * Analytics Dashboard Page
 *
 * Displays comprehensive gap-time event analytics including:
 * - KPI summary cards
 * - Area breakdown
 * - Activity ranking
 * - Time-of-day patterns
 */

// Fetch data on the server
async function getAnalytics() {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // ============================================================================
  // 1. KPI SUMMARY (Last 7 days)
  // ============================================================================

  const [
    totalSessions,
    viewRecommendations,
    clickBook,
    completeBooking,
  ] = await Promise.all([
    // Total unique sessions
    prisma.gapEvent.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: { sessionId: true },
      distinct: ['sessionId'],
    }).then((sessions) => sessions.length),

    // VIEW_RECOMMENDATIONS events
    prisma.gapEvent.count({
      where: {
        eventType: 'VIEW_RECOMMENDATIONS',
        createdAt: { gte: sevenDaysAgo },
      },
    }),

    // CLICK_BOOK events
    prisma.gapEvent.count({
      where: {
        eventType: 'CLICK_BOOK',
        createdAt: { gte: sevenDaysAgo },
      },
    }),

    // COMPLETE_BOOKING events
    prisma.gapEvent.count({
      where: {
        eventType: 'COMPLETE_BOOKING',
        createdAt: { gte: sevenDaysAgo },
      },
    }),
  ]);

  // Calculate conversion rates
  const viewToClickRate =
    viewRecommendations > 0
      ? ((clickBook / viewRecommendations) * 100).toFixed(2)
      : '0.00';
  const clickToCompleteRate =
    clickBook > 0 ? ((completeBooking / clickBook) * 100).toFixed(2) : '0.00';

  // ============================================================================
  // 2. AREA BREAKDOWN (Last 7 days)
  // ============================================================================

  const areaEvents = await prisma.gapEvent.findMany({
    where: {
      createdAt: { gte: sevenDaysAgo },
      areaCode: { not: null },
    },
    select: {
      areaCode: true,
      sessionId: true,
      eventType: true,
    },
  });

  // Aggregate by area
  const areaBreakdown = areaEvents.reduce((acc, event) => {
    const area = event.areaCode!;
    if (!acc[area]) {
      acc[area] = {
        sessions: new Set<string>(),
        viewRecommendations: 0,
        clickBook: 0,
        completeBooking: 0,
      };
    }

    acc[area].sessions.add(event.sessionId);

    if (event.eventType === 'VIEW_RECOMMENDATIONS') {
      acc[area].viewRecommendations++;
    } else if (event.eventType === 'CLICK_BOOK') {
      acc[area].clickBook++;
    } else if (event.eventType === 'COMPLETE_BOOKING') {
      acc[area].completeBooking++;
    }

    return acc;
  }, {} as Record<string, { sessions: Set<string>; viewRecommendations: number; clickBook: number; completeBooking: number }>);

  const areaBreakdownData = Object.entries(areaBreakdown).map(
    ([area, data]) => {
      const viewToClick =
        data.viewRecommendations > 0
          ? ((data.clickBook / data.viewRecommendations) * 100).toFixed(1)
          : '0.0';
      const clickToComplete =
        data.clickBook > 0
          ? ((data.completeBooking / data.clickBook) * 100).toFixed(1)
          : '0.0';

      return {
        areaCode: area,
        sessions: data.sessions.size,
        viewRecommendations: data.viewRecommendations,
        clickBook: data.clickBook,
        completeBooking: data.completeBooking,
        viewToClickConversion: viewToClick,
        clickToCompleteConversion: clickToComplete,
      };
    }
  );

  // Sort by sessions (descending)
  areaBreakdownData.sort((a, b) => b.sessions - a.sessions);

  // ============================================================================
  // 3. ACTIVITY RANKING (Last 30 days)
  // ============================================================================

  const activityEvents = await prisma.gapEvent.findMany({
    where: {
      createdAt: { gte: thirtyDaysAgo },
      activityId: { not: null },
      eventType: { in: ['CLICK_BOOK', 'COMPLETE_BOOKING'] },
    },
    select: {
      activityId: true,
      eventType: true,
      activity: {
        select: {
          title: true,
          areaCode: true,
          partner: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  // Aggregate by activity
  const activityRanking = activityEvents.reduce((acc, event) => {
    const activityId = event.activityId!;
    if (!acc[activityId]) {
      acc[activityId] = {
        title: event.activity?.title || 'Unknown',
        partnerName: event.activity?.partner?.name || 'N/A',
        areaCode: event.activity?.areaCode || 'N/A',
        clickBook: 0,
        completeBooking: 0,
      };
    }

    if (event.eventType === 'CLICK_BOOK') {
      acc[activityId].clickBook++;
    } else if (event.eventType === 'COMPLETE_BOOKING') {
      acc[activityId].completeBooking++;
    }

    return acc;
  }, {} as Record<string, { title: string; partnerName: string; areaCode: string; clickBook: number; completeBooking: number }>);

  const activityRankingData = Object.entries(activityRanking)
    .map(([activityId, data]) => {
      const conversionRate =
        data.clickBook > 0
          ? ((data.completeBooking / data.clickBook) * 100).toFixed(1)
          : '0.0';

      return {
        activityId,
        title: data.title,
        partnerName: data.partnerName,
        areaCode: data.areaCode,
        clickBook: data.clickBook,
        completeBooking: data.completeBooking,
        conversionRate,
      };
    })
    .sort((a, b) => b.clickBook - a.clickBook)
    .slice(0, 10); // Top 10

  // ============================================================================
  // 4. TIME-OF-DAY PATTERN (Last 7 days)
  // ============================================================================

  const timeOfDayEvents = await prisma.gapEvent.findMany({
    where: {
      createdAt: { gte: sevenDaysAgo },
      eventType: { in: ['VIEW_RECOMMENDATIONS', 'CLICK_BOOK', 'COMPLETE_BOOKING'] },
    },
    select: {
      createdAt: true,
      eventType: true,
    },
  });

  // Aggregate by hour (0-23) in JST (UTC+9)
  const hourlyData = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    viewRecommendations: 0,
    clickBook: 0,
    completeBooking: 0,
  }));

  timeOfDayEvents.forEach((event) => {
    // Convert to JST (add 9 hours to UTC)
    const jstDate = new Date(event.createdAt.getTime() + 9 * 60 * 60 * 1000);
    const hour = jstDate.getUTCHours();

    if (event.eventType === 'VIEW_RECOMMENDATIONS') {
      hourlyData[hour].viewRecommendations++;
    } else if (event.eventType === 'CLICK_BOOK') {
      hourlyData[hour].clickBook++;
    } else if (event.eventType === 'COMPLETE_BOOKING') {
      hourlyData[hour].completeBooking++;
    }
  });

  return {
    kpis: {
      totalSessions,
      viewRecommendations,
      clickBook,
      completeBooking,
      viewToClickRate,
      clickToCompleteRate,
    },
    areaBreakdown: areaBreakdownData,
    activityRanking: activityRankingData,
    timeOfDayData: hourlyData,
  };
}

export default async function GapTimeAnalyticsPage() {
  const analytics = await getAnalytics();

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Gap-time Analytics
        </h1>
        <p className="text-gray-600">
          Comprehensive insights into user behavior and activity performance
        </p>
      </div>

      {/* ========================================================================
          1. KPI SUMMARY CARDS
          ======================================================================== */}
      <section>
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          Key Metrics (Last 7 Days)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <KpiCard
            title="Total Sessions"
            value={analytics.kpis.totalSessions.toLocaleString()}
            subtitle="Unique user sessions"
          />
          <KpiCard
            title="View Recommendations"
            value={analytics.kpis.viewRecommendations.toLocaleString()}
            subtitle="Times users viewed recommendations"
          />
          <KpiCard
            title="Click Book"
            value={analytics.kpis.clickBook.toLocaleString()}
            subtitle="Booking attempts"
          />
          <KpiCard
            title="Complete Booking"
            value={analytics.kpis.completeBooking.toLocaleString()}
            subtitle="Successfully completed bookings"
          />
          <KpiCard
            title="View → Click Rate"
            value={`${analytics.kpis.viewToClickRate}%`}
            subtitle="Conversion from view to click"
          />
          <KpiCard
            title="Click → Complete Rate"
            value={`${analytics.kpis.clickToCompleteRate}%`}
            subtitle="Conversion from click to booking"
          />
        </div>
      </section>

      {/* ========================================================================
          2. AREA BREAKDOWN
          ======================================================================== */}
      <section className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          Performance by Area (Last 7 Days)
        </h2>
        {analytics.areaBreakdown.length === 0 ? (
          <p className="text-gray-500 text-center py-8">
            No area data available yet
          </p>
        ) : (
          <DataTable
            columns={[
              { header: 'Area', accessor: 'areaCode' },
              {
                header: 'Sessions',
                accessor: 'sessions',
                className: 'text-gray-700 font-medium',
              },
              {
                header: 'View Recs',
                accessor: 'viewRecommendations',
                className: 'text-gray-700',
              },
              {
                header: 'Click Book',
                accessor: 'clickBook',
                className: 'text-gray-700',
              },
              {
                header: 'Complete',
                accessor: 'completeBooking',
                className: 'text-gray-700',
              },
              {
                header: 'View→Click %',
                accessor: (row) => `${row.viewToClickConversion}%`,
                className: 'text-blue-600 font-medium',
              },
              {
                header: 'Click→Complete %',
                accessor: (row) => `${row.clickToCompleteConversion}%`,
                className: 'text-green-600 font-medium',
              },
            ]}
            data={analytics.areaBreakdown}
          />
        )}
      </section>

      {/* ========================================================================
          3. ACTIVITY RANKING
          ======================================================================== */}
      <section className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          Top 10 Activities (Last 30 Days)
        </h2>
        {analytics.activityRanking.length === 0 ? (
          <p className="text-gray-500 text-center py-8">
            No activity data available yet
          </p>
        ) : (
          <DataTable
            columns={[
              {
                header: 'Rank',
                accessor: (_, index) => (
                  <span className="font-bold text-gray-600">#{index! + 1}</span>
                ),
              },
              { header: 'Activity', accessor: 'title', className: 'font-medium' },
              { header: 'Partner', accessor: 'partnerName', className: 'text-gray-600' },
              { header: 'Area', accessor: 'areaCode', className: 'text-gray-600' },
              {
                header: 'Click Book',
                accessor: 'clickBook',
                className: 'text-blue-600 font-medium',
              },
              {
                header: 'Complete',
                accessor: 'completeBooking',
                className: 'text-green-600 font-medium',
              },
              {
                header: 'Conversion %',
                accessor: (row) => `${row.conversionRate}%`,
                className: 'text-purple-600 font-semibold',
              },
            ]}
            data={analytics.activityRanking}
          />
        )}
      </section>

      {/* ========================================================================
          4. TIME-OF-DAY PATTERN
          ======================================================================== */}
      <section className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          Activity by Time of Day (Last 7 Days, JST)
        </h2>
        <p className="text-sm text-gray-600 mb-6">
          Shows when users are most active throughout the day
        </p>
        <TimeOfDayChart data={analytics.timeOfDayData} />
      </section>

      {/* Extension Ideas */}
      <section className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-blue-900 mb-2">
          📊 Future Enhancements
        </h3>
        <ul className="space-y-2 text-sm text-blue-800">
          <li>• Filter by nationality (e.g., US, KR, TH tourists)</li>
          <li>• Analyze by motive tags (Local food, Hidden gems, etc.)</li>
          <li>• Funnel analysis with drop-off points</li>
          <li>• Cohort analysis and retention metrics</li>
          <li>• Real-time dashboard with WebSocket updates</li>
          <li>• Export data to CSV/Excel for deeper analysis</li>
        </ul>
      </section>
    </div>
  );
}

// Revalidate every 5 minutes
export const revalidate = 300;
