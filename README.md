# Gappy Event Analytics System

A robust gap-time event logging and analytics system for the Gappy platform - an AI-native micro-travel platform for inbound tourists in Japan.

## 🎯 Overview

This system enables comprehensive tracking and analysis of user behavior, activity performance, and conversion metrics across the Gappy platform. Built with:

- **PostgreSQL + Prisma** for robust data storage
- **Next.js 14** (App Router) for web and admin applications
- **TypeScript** for type safety
- **Recharts** for data visualization
- **Turborepo** for efficient monorepo management

## 📁 Project Structure

```
gaptimeeventlog/
├── apps/
│   ├── web/                    # Main user-facing Next.js app
│   │   └── src/app/api/events/ # Event ingestion API
│   └── admin/                  # Admin dashboard Next.js app
│       └── src/app/analytics/  # Analytics dashboards
├── packages/
│   ├── database/               # Prisma schema and client
│   ├── core/                   # Shared business logic & event client
│   └── ui/                     # Reusable UI components
└── package.json
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18 or higher
- PostgreSQL 14 or higher
- pnpm 8.x (recommended)

### Installation

1. **Clone the repository**

```bash
cd gaptimeeventlog
```

2. **Install dependencies**

```bash
pnpm install
```

3. **Set up environment variables**

```bash
cp .env.example .env
```

Edit `.env` and configure your database connection:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/gappy?schema=public"
NEXT_PUBLIC_API_URL="http://localhost:3000"
```

4. **Generate Prisma client and push schema**

```bash
pnpm db:generate
pnpm db:push
```

5. **Start development servers**

```bash
# Start all apps (web + admin)
pnpm dev

# Or start individually:
# Web app (port 3000)
pnpm --filter @gappy/web dev

# Admin app (port 3001)
pnpm --filter @gappy/admin dev
```

6. **Access the applications**

- **Web app**: http://localhost:3000
- **Admin dashboard**: http://localhost:3001
- **Analytics dashboard**: http://localhost:3001/analytics/gap-time

## 📊 Part 1: Gap-time Event Log Schema

### GapEvent Model

The core event log model tracks all user interactions:

```prisma
model GapEvent {
  id        String   @id @default(cuid())
  createdAt DateTime @default(now())

  // Session and User tracking
  sessionId String
  userId    String?

  // Event metadata
  eventType GapEventType

  // Location context
  areaCode String? // e.g., "SHIBUYA", "SHINJUKU", "ASAKUSA"
  lat      Float?
  lng      Float?

  // User context
  nationality String?  // ISO country code (e.g., "US", "KR", "TH")
  language    String?  // ISO language code (e.g., "en", "ja", "ko")
  motiveTags  String[] // e.g., ["Local food", "Hidden gems"]

  // Activity context
  activityId     String?
  activitySlotId String?
  reservationId  String?

  // UI/UX context
  uiContext          Json? // App version, screen name, etc.
  recommendationRank Int?  // Position in recommendation list
  timeToClickMs      Int?  // Time from view to click
}
```

### Event Types

```typescript
enum GapEventType {
  OPEN_APP                  // User opens the app
  VIEW_RECOMMENDATIONS      // User views activity recommendations
  VIEW_ACTIVITY_DETAIL      // User views specific activity details
  CLICK_BOOK                // User clicks book button
  COMPLETE_BOOKING          // User completes booking
  DISMISS_RECOMMENDATIONS   // User dismisses recommendations
  CHANGE_FILTERS            // User changes filter settings
}
```

### Relationships

The `GapEvent` model relates to existing models:

- **User**: Optional foreign key - events can be anonymous or tied to a user
- **Activity**: Tracks which activities users interact with
- **ActivitySlot**: Tracks specific time slots users are interested in
- **Reservation**: Links completed bookings to the event trail

### Indexes

Optimized indexes for common query patterns:

```prisma
@@index([sessionId])           // Session-based queries
@@index([userId])              // User-based queries
@@index([eventType])           // Event type filtering
@@index([areaCode])            // Area-based analysis
@@index([activityId])          // Activity performance
@@index([createdAt])           // Time-based queries
@@index([sessionId, createdAt]) // Session timeline
@@index([eventType, createdAt]) // Event trends
```

## 🔌 Part 2: Event Ingestion API

### API Endpoint

**POST** `/api/events`

Accepts JSON payloads to log gap-time events.

### Request Body

```typescript
{
  sessionId: string;           // Required
  userId?: string;
  eventType: GapEventType;     // Required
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
```

### Response

```typescript
// Success
{
  success: true,
  eventId: "clx1234567890"
}

// Error
{
  success: false,
  error: "Error message",
  details?: ValidationError[]
}
```

### Usage Examples

#### Using Convenience Methods (Recommended)

The events client provides semantic helper methods with automatic defaults:

```typescript
import { eventsClient } from '@gappy/core';

// 1. Log when user views recommendations
await eventsClient.logViewRecommendations({
  areaCode: 'SHIBUYA',
  motiveTags: ['Local food', 'Hidden gems'],
  nationality: 'US',
  language: 'en',
});
// Device type and OS are auto-detected
// Session ID auto-managed via localStorage

// 2. Log when user clicks an activity card
await eventsClient.logActivityClick({
  activityId: 'activity_123',
  recommendationRank: 2,      // Position in list
  timeToClickMs: 3500,        // Time since recommendations shown
});

// 3. Log when user clicks "Book" button
await eventsClient.logBookingClick({
  activityId: 'activity_123',
  activitySlotId: 'slot_456',
});

// 4. Log when booking is completed
await eventsClient.logCompleteBooking({
  reservationId: 'res_789',
  activityId: 'activity_123',
  activitySlotId: 'slot_456',
  partnerId: 'partner_hotel_123', // Attribution credit
});
```

#### Using the Low-Level API

For full control, use the base `logEvent` method:

```typescript
import { eventsClient, getSessionId } from '@gappy/core';

// Manual event logging
await eventsClient.logEvent({
  sessionId: getSessionId(),
  userId: user?.id,
  eventType: 'VIEW_RECOMMENDATIONS',
  areaCode: 'SHIBUYA',
  lat: 35.6595,
  lng: 139.7004,
  nationality: 'US',
  language: 'en',
  motiveTags: ['Local food', 'Hidden gems'],
  deviceType: 'MOBILE',
  osFamily: 'iOS',
  referrer: 'hotel_qr',
  partnerId: 'partner_hotel_123',
  uiContext: {
    screen: 'home',
    appVersion: '1.0.0',
  },
});
```

#### Device Detection

The client auto-detects device information, but you can override:

```typescript
import { detectDeviceType, detectOsFamily } from '@gappy/core';

const deviceType = detectDeviceType(); // 'MOBILE' | 'DESKTOP' | 'TABLET' | 'OTHER'
const osFamily = detectOsFamily();     // 'iOS' | 'Android' | 'Windows' | ...

await eventsClient.logViewRecommendations({
  deviceType,  // Explicitly specify if needed
  osFamily,
  // ... other params
});
```

### Frontend Integration

```typescript
// packages/core/src/eventsClient.ts
import { eventsClient, generateSessionId, getSessionId } from '@gappy/core';

// Initialize session (e.g., in layout or app component)
const sessionId = getSessionId(); // Automatically manages localStorage

// Log events throughout your app
eventsClient.logEvent({
  sessionId,
  eventType: 'OPEN_APP',
  areaCode: currentArea,
  lat: userLocation.lat,
  lng: userLocation.lng,
});
```

## 📈 Part 3: Analytics Dashboard

### Features

The analytics dashboard (`/analytics/gap-time`) provides four key sections:

#### 1. KPI Summary Cards (Last 7 Days)

- **Total Sessions**: Unique user sessions
- **View Recommendations**: Times users viewed recommendations
- **Click Book**: Booking button clicks
- **Complete Booking**: Successfully completed bookings
- **View → Click Rate**: Conversion from viewing to clicking
- **Click → Complete Rate**: Conversion from clicking to booking

#### 2. Area Breakdown (Last 7 Days)

Table showing performance metrics by area:
- Sessions per area
- View recommendations count
- Click book count
- Complete booking count
- View→Click conversion %
- Click→Complete conversion %

#### 3. Activity Ranking (Last 30 Days)

Top 10 activities by CLICK_BOOK events:
- Activity title
- Partner name
- Area code
- Click book count
- Complete booking count
- Conversion rate %

#### 4. Time-of-Day Pattern (Last 7 Days)

Bar chart showing hourly activity patterns (JST timezone):
- View Recommendations by hour
- Click Book by hour
- Complete Booking by hour

Helps identify peak usage times for optimization.

### Query Examples

The dashboard uses Prisma for efficient data aggregation:

```typescript
// Count unique sessions in last 7 days
const totalSessions = await prisma.gapEvent.findMany({
  where: { createdAt: { gte: sevenDaysAgo } },
  select: { sessionId: true },
  distinct: ['sessionId'],
}).then((sessions) => sessions.length);

// Area breakdown with aggregation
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

// Activity ranking with relations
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
        partner: { select: { name: true } },
      },
    },
  },
});
```

## 🔮 Future Enhancements

### Planned Features

1. **Nationality Analysis**
   - Performance breakdown by tourist nationality
   - Popular areas per nationality
   - Language preference correlation

2. **Motive Tag Analysis**
   - Most popular motive combinations
   - Tag-based conversion rates
   - Activity recommendations by motive

3. **Advanced Funnels**
   - Multi-step conversion funnels
   - Drop-off point identification
   - A/B test result tracking

4. **Cohort Analysis**
   - User retention by cohort
   - Repeat booking analysis
   - Lifetime value tracking

5. **Real-time Dashboard**
   - WebSocket-based live updates
   - Current active sessions
   - Real-time conversion tracking

6. **Export Capabilities**
   - CSV/Excel export
   - Custom date range selection
   - API for external BI tools

### Extending the System

#### Adding New Event Types

1. Update the enum in `schema.prisma`:

```prisma
enum GapEventType {
  OPEN_APP
  VIEW_RECOMMENDATIONS
  // ... existing types
  SHARE_ACTIVITY        // New type
  ADD_TO_FAVORITES      // New type
}
```

2. Run `pnpm db:generate` and `pnpm db:push`

3. Use the new types in your app:

```typescript
await eventsClient.logEvent({
  sessionId: getSessionId(),
  eventType: 'SHARE_ACTIVITY',
  activityId: activityId,
});
```

#### Adding Custom Fields

To track additional data, use the `uiContext` JSONB field:

```typescript
await eventsClient.logEvent({
  sessionId: getSessionId(),
  eventType: 'VIEW_ACTIVITY_DETAIL',
  activityId: activityId,
  uiContext: {
    referrer: 'search',
    searchQuery: 'sushi shibuya',
    deviceType: 'mobile',
    connectionSpeed: 'fast',
  },
});
```

#### Creating Custom Analytics Views

Add new pages in `apps/admin/src/app/analytics/`:

```typescript
// apps/admin/src/app/analytics/nationality/page.tsx
export default async function NationalityAnalyticsPage() {
  const data = await prisma.gapEvent.groupBy({
    by: ['nationality'],
    where: {
      nationality: { not: null },
      createdAt: { gte: thirtyDaysAgo },
    },
    _count: { id: true },
  });

  // Render your custom analytics...
}
```

## 🛠️ Available Scripts

```bash
# Development
pnpm dev                 # Start all apps in development mode
pnpm build              # Build all apps for production
pnpm lint               # Run linting across all packages
pnpm test               # Run all tests

# Database
pnpm db:generate        # Generate Prisma client
pnpm db:push           # Push schema to database (dev)
pnpm db:migrate        # Create and run migrations (production)
pnpm db:studio         # Open Prisma Studio

# Analytics
pnpm analytics:summary              # Print analytics summary (last 7 days)
pnpm analytics:summary --days=30    # Print analytics summary (last 30 days)

# Testing
pnpm --filter database test         # Run database tests
pnpm --filter database test:watch   # Run tests in watch mode

# Individual apps
pnpm --filter @gappy/web dev
pnpm --filter @gappy/admin dev
```

### Analytics Summary Script

The `analytics:summary` script provides a quick console-based overview of key metrics:

```bash
pnpm analytics:summary
```

**Output includes:**
- Top-level metrics (sessions, views, clicks, bookings, conversion rates)
- Top 5 areas by clicks and completions
- Top 5 activities by clicks and completions
- Device breakdown (mobile, desktop, tablet)
- Top 5 nationalities

**Custom date range:**
```bash
pnpm analytics:summary --days=14  # Last 14 days
pnpm analytics:summary --days=90  # Last 90 days
```

**Use cases:**
- Quick health checks
- Daily standup metrics
- Sales team reports
- Debugging event ingestion
- Partner performance reviews

### Testing

The project includes basic consistency tests for the event logging system.

```bash
# Run all tests
pnpm test

# Run database tests specifically
pnpm --filter database test

# Watch mode for development
pnpm --filter database test:watch
```

**Test Coverage:**
- GapEvent model creation with required and optional fields
- Device type defaults
- JSON uiContext storage
- Conversion rate calculations (view→click, click→complete)
- Data integrity (lat/lng ranges, motiveTags)
- Query performance (groupBy, distinct)

**Test Database Setup:**
Tests use the same DATABASE_URL from your .env file. For production testing, you may want to:
1. Use a separate test database
2. Run tests in a transaction that rolls back
3. Use Docker for isolated test databases

**Adding New Tests:**
Create new test files in `packages/database/tests/`:

```typescript
// packages/database/tests/myFeature.test.ts
import { describe, it, expect } from 'vitest';
import { prisma } from '../src/index';

describe('My Feature', () => {
  it('should do something', async () => {
    // Your test here
    expect(true).toBe(true);
  });
});
```

## 📝 Database Migrations

For production deployments, use migrations instead of `db:push`:

```bash
# Create a new migration
pnpm db:migrate

# Apply migrations in production
pnpm --filter database prisma migrate deploy
```

## 🔒 Security Considerations

1. **API Authentication**: Add authentication to the `/api/events` endpoint in production
2. **Rate Limiting**: Implement rate limiting to prevent abuse
3. **Data Privacy**: Consider GDPR/privacy requirements for user data
4. **SQL Injection**: Prisma protects against SQL injection by default
5. **CORS**: Configure CORS policies for your frontend domains

## 🧪 Testing

### Testing Event Ingestion

```bash
curl -X POST http://localhost:3000/api/events \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "test_session_123",
    "eventType": "VIEW_RECOMMENDATIONS",
    "areaCode": "SHIBUYA",
    "lat": 35.6595,
    "lng": 139.7004
  }'
```

Expected response:
```json
{
  "success": true,
  "eventId": "clx..."
}
```

## 📚 Technology Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Charts**: Recharts
- **Styling**: Tailwind CSS
- **Monorepo**: Turborepo + pnpm workspaces

## 📄 License

Private - Gappy Platform

## 🤝 Contributing

This is a private project for the Gappy platform. For questions or issues, contact the development team.

---

**Built with ❤️ for Gappy - Making every gap time memorable in Japan**
