# Gappy Database Schema Documentation

## Overview

This document provides detailed documentation of the Gappy database schema, with a focus on the gap-time event logging system.

## Entity Relationship Diagram (Conceptual)

```
┌──────────┐          ┌──────────────┐          ┌──────────┐
│  User    │──────────│  GapEvent    │──────────│ Activity │
└──────────┘   0..*   └──────────────┘   0..*   └──────────┘
     │                        │                        │
     │                        │                        │
     │ 1..*            0..*   │                  1..*  │
     │                        │                        │
┌──────────────┐       ┌──────────────────┐    ┌──────────┐
│ Reservation  │───────│  ActivitySlot    │────│  Venue   │
└──────────────┘       └──────────────────┘    └──────────┘
                                                      │
                                                      │ *..1
                                                      │
                                                ┌──────────┐
                                                │ Partner  │
                                                └──────────┘
```

## Core Models

### User

Represents tourists and customers using the Gappy platform.

```prisma
model User {
  id           String   @id @default(cuid())
  email        String   @unique
  name         String?
  nationality  String?  // ISO 3166-1 alpha-2 (US, JP, KR, etc.)
  language     String?  // ISO 639-1 (en, ja, ko, etc.)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  reservations Reservation[]
  gapEvents    GapEvent[]
}
```

**Key Fields:**
- `nationality`: Used for demographic analysis and personalization
- `language`: Determines content language preferences
- Both fields are also captured in GapEvent for anonymous users

**Relationships:**
- Has many Reservations (booking history)
- Has many GapEvents (activity trail)

---

### Partner

Represents businesses offering activities on the Gappy platform.

```prisma
model Partner {
  id          String   @id @default(cuid())
  name        String
  email       String   @unique
  description String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  venues     Venue[]
  activities Activity[]
}
```

**Relationships:**
- Has many Venues (physical locations)
- Has many Activities (can offer activities without venues)

---

### Venue

Physical locations where activities take place.

```prisma
model Venue {
  id          String   @id @default(cuid())
  partnerId   String
  name        String
  areaCode    String   // "SHIBUYA", "SHINJUKU", "ASAKUSA", etc.
  address     String?
  lat         Float?   // Latitude for mapping
  lng         Float?   // Longitude for mapping
  description String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  partner    Partner    @relation(...)
  activities Activity[]
}
```

**Key Fields:**
- `areaCode`: Standardized area identifier for analytics
- `lat/lng`: Geographic coordinates for proximity searches

**Indexes:**
- `partnerId`: Quick lookup of partner venues
- `areaCode`: Area-based queries and analytics

---

### Activity

Individual activities/experiences offered to tourists.

```prisma
model Activity {
  id          String   @id @default(cuid())
  partnerId   String
  venueId     String?  // Optional: some activities don't need venues
  title       String
  description String?
  areaCode    String
  durationMin Int      // Duration in minutes (15-120)
  price       Int      // Price in JPY
  tags        String[] // ["Local food", "Hidden gems", "Cultural"]
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  partner       Partner         @relation(...)
  venue         Venue?          @relation(...)
  slots         ActivitySlot[]
  reservations  Reservation[]
  gapEvents     GapEvent[]
}
```

**Key Fields:**
- `durationMin`: Fits gap-time concept (15-120 minutes)
- `tags`: Used for motive-based recommendations
- `isActive`: Soft-delete flag for analytics continuity

**Indexes:**
- `partnerId`, `venueId`, `areaCode`: Common filter combinations
- `isActive`: Quick filtering of available activities

---

### ActivitySlot

Time slots when activities are available.

```prisma
model ActivitySlot {
  id          String   @id @default(cuid())
  activityId  String
  startTime   DateTime
  endTime     DateTime
  capacity    Int      // Maximum bookings
  booked      Int      @default(0)  // Current bookings
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  activity     Activity      @relation(...)
  reservations Reservation[]
  gapEvents    GapEvent[]
}
```

**Business Logic:**
- `booked <= capacity`: Enforced by application logic
- Slots can be marked inactive without deletion for historical data

**Indexes:**
- `activityId`: Quick lookup of activity availability
- `startTime`: Time-based queries (e.g., "available today")
- `isActive`: Filter available slots

---

### Reservation

Completed or pending bookings.

```prisma
model Reservation {
  id             String   @id @default(cuid())
  userId         String
  activityId     String
  activitySlotId String
  status         String   // "PENDING", "CONFIRMED", "CANCELLED"
  numGuests      Int      @default(1)
  totalPrice     Int
  notes          String?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  user         User         @relation(...)
  activity     Activity     @relation(...)
  activitySlot ActivitySlot @relation(...)
  gapEvents    GapEvent[]
}
```

**Status Flow:**
```
PENDING → CONFIRMED
        → CANCELLED
```

**Indexes:**
- `userId`: User booking history
- `activityId`, `activitySlotId`: Activity bookings
- `status`: Filter by booking status
- `createdAt`: Recent bookings, trend analysis

---

## Gap-Time Event Log

### GapEvent

The core event tracking model - an append-only log of all user interactions.

```prisma
enum GapEventType {
  OPEN_APP                 // User opens the app
  VIEW_RECOMMENDATIONS     // User views activity recommendations
  VIEW_ACTIVITY_DETAIL     // User views specific activity details
  CLICK_BOOK               // User clicks book button
  COMPLETE_BOOKING         // User completes booking
  DISMISS_RECOMMENDATIONS  // User dismisses recommendations
  CHANGE_FILTERS           // User changes filter settings
}

enum DeviceType {
  MOBILE                   // Mobile phone (iOS/Android)
  DESKTOP                  // Desktop computer
  TABLET                   // Tablet device
  OTHER                    // Unknown or other device type
}

model GapEvent {
  id        String       @id @default(cuid())
  createdAt DateTime     @default(now())

  // Session and User tracking
  sessionId String
  userId    String?

  // Event metadata
  eventType GapEventType

  // Location context
  areaCode String?
  lat      Float?
  lng      Float?

  // User context
  nationality String?
  language    String?
  motiveTags  String[]

  // Device context (NEW)
  deviceType DeviceType   @default(OTHER)
  osFamily   String?      // e.g., "iOS", "Android", "Windows"

  // Traffic attribution (NEW)
  referrer  String?        // Where the user came from
  partnerId String?        // Partner who drove this traffic

  // Activity context
  activityId     String?
  activitySlotId String?
  reservationId  String?

  // UI/UX context
  uiContext          Json?
  recommendationRank Int?
  timeToClickMs      Int?

  // Relations
  user         User?         @relation(...)
  activity     Activity?     @relation(...)
  activitySlot ActivitySlot? @relation(...)
  reservation  Reservation?  @relation(...)
  partner      Partner?      @relation(...)
}
```

### Design Principles

#### 1. Append-Only Architecture

- **Never update or delete**: GapEvent records are immutable
- **Why**: Preserves complete audit trail, enables time-travel queries
- **Benefit**: Can reconstruct user journeys at any point in time

#### 2. Denormalization

Many fields are denormalized (duplicated from related entities):

```prisma
// Example: nationality and language
GapEvent {
  nationality String?  // Also in User model
  language    String?  // Also in User model
}
```

**Why denormalize?**
- **Performance**: Avoid JOINs for common analytics queries
- **Anonymous users**: Can track nationality/language without user accounts
- **Historical accuracy**: If user changes language, events still reflect original context
- **Flexibility**: Events can be logged before user creation

#### 3. Optional Foreign Keys

All relations are optional (`String?` instead of `String`):

```prisma
userId    String?  // Not required
activityId String? // Not required
```

**Why optional?**
- **Anonymous tracking**: Users may not be logged in
- **Soft deletes**: If Activity is deleted, events remain
- **Flexibility**: Not all events involve activities

#### 4. Strategic Indexing

Indexes optimize common query patterns:

```prisma
// Single-column indexes
@@index([sessionId])            // Session-based analysis
@@index([userId])               // User behavior analysis
@@index([eventType])            // Event type filtering
@@index([areaCode])             // Geographic analysis
@@index([activityId])           // Activity performance
@@index([partnerId])            // Partner attribution (NEW)
@@index([createdAt])            // Time-series queries

// Composite indexes for analytics queries
@@index([sessionId, createdAt]) // Session timelines
@@index([eventType, createdAt]) // Event trends over time
@@index([createdAt, eventType]) // Time-first filtering (NEW)
@@index([areaCode, createdAt])  // Area performance over time (NEW)
@@index([partnerId, createdAt]) // Partner ROI tracking (NEW)
@@index([deviceType, createdAt])// Device analytics (NEW)
```

**Index Strategy:**
- **Time-first composites** (`createdAt, eventType`) support dashboard filters
  - Queries typically filter by date range FIRST, then event type
  - e.g., "Show CLICK_BOOK events in last 7 days"
- **Attribution indexes** (`partnerId, createdAt`) enable partner analytics
  - "Which partners drove the most bookings this month?"
- **Device analytics** (`deviceType, createdAt`) for platform insights
  - "Mobile vs desktop conversion rates this week"

**Cost vs. Benefit:**
- Indexes speed up reads but slow down writes
- GapEvent is write-heavy but analytics are read-heavy
- Indexes chosen based on actual analytics dashboard queries
- New composites (NEW) optimize the enhanced dashboard with filters

### Field Reference

#### Session and User Tracking

| Field | Type | Purpose | Example |
|-------|------|---------|---------|
| `sessionId` | String | Groups events from single app session | `"session_1234567890_abc"` |
| `userId` | String? | Links to authenticated user | `"user_xyz123"` |

**Session Strategy:**
- Generated on app open, stored in localStorage
- Persists across page reloads (same session)
- New session = new app launch or cleared storage
- Enables funnel analysis within a session

#### Event Metadata

| Field | Type | Purpose | Values |
|-------|------|---------|--------|
| `eventType` | Enum | Categorizes the user action | See GapEventType enum |

**Event Type Guide:**

- `OPEN_APP`: Track app launches, calculate DAU/MAU
- `VIEW_RECOMMENDATIONS`: User sees activity list (funnel start)
- `VIEW_ACTIVITY_DETAIL`: User clicks for more info (engagement)
- `CLICK_BOOK`: User initiates booking (funnel step)
- `COMPLETE_BOOKING`: Successful booking (conversion)
- `DISMISS_RECOMMENDATIONS`: User rejects suggestions (signal for ML)
- `CHANGE_FILTERS`: User modifies search criteria (preferences)

#### Location Context

| Field | Type | Purpose | Example |
|-------|------|---------|---------|
| `areaCode` | String? | Standardized area identifier | `"SHIBUYA"` |
| `lat` | Float? | GPS latitude | `35.6595` |
| `lng` | Float? | GPS longitude | `139.7004` |

**Area Codes** (Standardized list):
- `SHIBUYA` - Shibuya district
- `SHINJUKU` - Shinjuku district
- `ASAKUSA` - Asakusa district
- `HARAJUKU` - Harajuku area
- `ROPPONGI` - Roppongi district
- ... (extend as needed)

**When to use lat/lng vs areaCode:**
- Use both when available
- `areaCode` for standardized analytics
- `lat/lng` for proximity-based features

#### User Context

| Field | Type | Purpose | Example |
|-------|------|---------|---------|
| `nationality` | String? | Tourist's country (ISO 3166-1 alpha-2) | `"US"`, `"KR"`, `"TH"` |
| `language` | String? | App language (ISO 639-1) | `"en"`, `"ja"`, `"ko"` |
| `motiveTags` | String[] | User's stated interests | `["Local food", "Hidden gems"]` |

**Nationality Codes** (Common for Japan tourism):
- `US` - United States
- `CN` - China
- `KR` - South Korea
- `TW` - Taiwan
- `HK` - Hong Kong
- `TH` - Thailand
- `AU` - Australia
- `GB` - United Kingdom
- `FR` - France
- `DE` - Germany

**Motive Tags** (Recommended list):
- `"Local food"` - Culinary experiences
- `"Hidden gems"` - Off-the-beaten-path
- `"Cultural"` - Traditional Japanese culture
- `"Modern"` - Contemporary experiences
- `"Shopping"` - Retail experiences
- `"Nature"` - Parks, gardens
- `"Art"` - Museums, galleries
- `"Nightlife"` - Evening activities
- `"Family-friendly"` - Suitable for kids
- `"Instagram-worthy"` - Photo opportunities

#### Device Context (NEW)

| Field | Type | Purpose | Example |
|-------|------|---------|---------|
| `deviceType` | Enum | Type of device used | `MOBILE`, `DESKTOP`, `TABLET`, `OTHER` |
| `osFamily` | String? | Operating system family | `"iOS"`, `"Android"`, `"Windows"`, `"macOS"` |

**Why track device context?**

1. **UX Optimization**: Mobile vs desktop users behave differently
   - Mobile users may prefer shorter activities (15-30 min)
   - Desktop users may spend more time researching
2. **Performance Analysis**: Identify platform-specific issues
   - iOS app crashes vs Android stability
   - Mobile web vs native app conversion differences
3. **Personalization**: Tailor recommendations by platform
   - Push notifications for mobile users
   - Detailed itinerary planning for desktop users

**DeviceType Detection Strategy:**
```typescript
// Client-side detection
const getDeviceType = (): DeviceType => {
  const ua = navigator.userAgent;
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    return 'TABLET';
  }
  if (/Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(ua)) {
    return 'MOBILE';
  }
  return 'DESKTOP';
};
```

**osFamily Examples:**
- `"iOS"` - iPhone/iPad (from navigator.platform or userAgent)
- `"Android"` - Android devices
- `"Windows"` - Windows PC/tablets
- `"macOS"` - Mac computers
- `"Linux"` - Linux desktop

#### Traffic Attribution (NEW)

| Field | Type | Purpose | Example |
|-------|------|---------|---------|
| `referrer` | String? | Traffic source/channel | `"hotel_qr"`, `"google_search"`, `"instagram_ad"` |
| `partnerId` | String? | Partner who drove this traffic | ID of Partner model |

**Why track attribution?**

1. **Partner ROI**: Measure which partners drive quality traffic
   - Hotel QR codes in Shibuya → high conversion?
   - Tourist info centers → many views but low booking?
2. **Marketing Attribution**: Understand acquisition channels
   - Organic search vs paid ads
   - Social media vs direct traffic
3. **Revenue Sharing**: Fair compensation for traffic partners
   - Partner gets credit for bookings from their referrals

**Referrer Taxonomy** (Recommended standardized values):

**Physical Channels:**
- `"hotel_qr"` - QR code in hotel lobby
- `"venue_qr"` - QR code at venue/attraction
- `"tourist_info"` - Tourist information center
- `"partner_flyer"` - Physical flyer/brochure

**Digital Channels:**
- `"google_search"` - Organic Google search
- `"google_ads"` - Paid Google Ads
- `"instagram_ad"` - Instagram advertising
- `"facebook_ad"` - Facebook advertising
- `"email_campaign"` - Email marketing
- `"partner_website"` - Partner's website link
- `"dmo_website"` - Destination marketing org

**Direct:**
- `"direct"` - Direct URL entry
- `"app_store"` - Downloaded from app store
- `null` - Unknown/not tracked

**Partner Attribution Strategy:**
```typescript
// Example: Hotel partner gets credit for QR code scans
await eventsClient.logEvent({
  sessionId: getSessionId(),
  eventType: 'OPEN_APP',
  referrer: 'hotel_qr',
  partnerId: 'partner_hotel_shibuya_123',
  areaCode: 'SHIBUYA',
});

// Later, when user books:
await eventsClient.logEvent({
  eventType: 'COMPLETE_BOOKING',
  sessionId: getSessionId(),
  partnerId: 'partner_hotel_shibuya_123', // Same partner gets credit
  reservationId: reservationId,
});
```

#### Activity Context

| Field | Type | Purpose | When to populate |
|-------|------|---------|------------------|
| `activityId` | String? | Activity being viewed/booked | VIEW_ACTIVITY_DETAIL, CLICK_BOOK, COMPLETE_BOOKING |
| `activitySlotId` | String? | Specific time slot | CLICK_BOOK, COMPLETE_BOOKING |
| `reservationId` | String? | Completed booking | COMPLETE_BOOKING only |

**Relationship:**
```
activityId → activitySlotId → reservationId
(many)         (many)            (one)
```

#### UI/UX Context

| Field | Type | Purpose | Example |
|-------|------|---------|---------|
| `uiContext` | Json? | Flexible metadata about UI state | `{"screen": "home", "version": "1.2.0"}` |
| `recommendationRank` | Int? | Position in recommendation list (1-indexed) | `2` (second item) |
| `timeToClickMs` | Int? | Milliseconds from view to click | `3500` (3.5 seconds) |

**uiContext Examples:**

```typescript
// Example 1: Basic screen tracking
{
  screen: "home",
  appVersion: "1.2.0",
  platform: "iOS"
}

// Example 2: Search context
{
  screen: "search_results",
  searchQuery: "sushi shibuya",
  filterApplied: true,
  sortBy: "price"
}

// Example 3: Recommendation context
{
  screen: "recommendations",
  algorithmVersion: "v2.1",
  totalShown: 10,
  loadTimeMs: 450
}
```

**Performance Metrics:**

- `recommendationRank`: Measures listing effectiveness
  - Lower ranks getting more clicks = good ranking algorithm
  - High ranks getting clicks = users scrolling far (problem?)

- `timeToClickMs`: Measures engagement speed
  - Quick clicks (< 2s) = immediate interest
  - Slow clicks (> 10s) = careful consideration
  - Very slow (> 30s) = possible confusion

### Analytics Query Patterns

#### Pattern 1: Funnel Analysis

```typescript
// View → Click → Complete conversion funnel
const funnelData = await prisma.gapEvent.groupBy({
  by: ['eventType'],
  where: {
    eventType: {
      in: ['VIEW_RECOMMENDATIONS', 'CLICK_BOOK', 'COMPLETE_BOOKING']
    },
    createdAt: { gte: startDate }
  },
  _count: { id: true }
});
```

#### Pattern 2: Session Journey

```typescript
// Reconstruct a user's journey through the app
const sessionEvents = await prisma.gapEvent.findMany({
  where: { sessionId: 'session_xyz' },
  orderBy: { createdAt: 'asc' },
  include: {
    activity: {
      select: { title: true, areaCode: true }
    }
  }
});
```

#### Pattern 3: Activity Performance

```typescript
// Activities with best conversion rates
const activityStats = await prisma.gapEvent.groupBy({
  by: ['activityId'],
  where: {
    activityId: { not: null },
    eventType: { in: ['CLICK_BOOK', 'COMPLETE_BOOKING'] }
  },
  _count: { id: true }
});
```

#### Pattern 4: Geographic Heatmap

```typescript
// Events by area and time
const areaActivity = await prisma.gapEvent.groupBy({
  by: ['areaCode', 'eventType'],
  where: {
    areaCode: { not: null },
    createdAt: { gte: startDate }
  },
  _count: { id: true }
});
```

## Data Retention and Privacy

### Considerations

1. **Personal Data**
   - `userId`, `nationality`, `language` are PII
   - Consider GDPR/privacy requirements
   - Implement data export and deletion capabilities

2. **Retention Policy**
   - Recommendation: Keep raw events for 1-2 years
   - Archive aggregated data indefinitely
   - Implement automatic cleanup jobs

3. **Anonymization**
   - For long-term storage, consider removing `userId`
   - Keep `nationality` and `motiveTags` for ML
   - Preserve `sessionId` for funnel analysis (not PII)

### Example Retention Strategy

```typescript
// Archive events older than 1 year
const oneYearAgo = new Date();
oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

// Create aggregated summary
await prisma.eventSummary.create({
  data: {
    date: summaryDate,
    eventType: 'VIEW_RECOMMENDATIONS',
    areaCode: 'SHIBUYA',
    count: eventCount,
    avgTimeToClick: avgTime,
  }
});

// Then delete old events (carefully!)
await prisma.gapEvent.deleteMany({
  where: {
    createdAt: { lt: oneYearAgo }
  }
});
```

## Performance Optimization

### Write Performance

GapEvent is write-heavy. Optimizations:

1. **Batch Inserts**: Accumulate events client-side, send in batches
2. **Async Processing**: Use queue (Redis/BullMQ) for non-critical events
3. **Partitioning**: Partition table by `createdAt` for large datasets

### Read Performance

Analytics queries can be expensive. Optimizations:

1. **Materialized Views**: Pre-aggregate common queries
2. **Caching**: Cache dashboard data with 5-minute TTL
3. **Indexes**: Already optimized for common patterns
4. **Read Replicas**: Use PostgreSQL read replicas for analytics

### Example Materialized View

```sql
CREATE MATERIALIZED VIEW daily_area_stats AS
SELECT
  DATE(created_at) as date,
  area_code,
  event_type,
  COUNT(*) as event_count,
  COUNT(DISTINCT session_id) as unique_sessions
FROM gap_events
WHERE area_code IS NOT NULL
GROUP BY DATE(created_at), area_code, event_type;

-- Refresh daily
REFRESH MATERIALIZED VIEW daily_area_stats;
```

## Migration Strategy

### Adding New Fields

When adding fields to GapEvent:

1. Add field as **nullable** first
2. Deploy code that populates new field
3. Backfill if needed (carefully!)
4. Make required later if appropriate

```prisma
// Step 1: Add as nullable
model GapEvent {
  // ... existing fields
  deviceType String?  // NEW FIELD
}
```

### Versioning Events

Consider adding an event schema version:

```prisma
model GapEvent {
  // ... existing fields
  schemaVersion Int @default(1)
}
```

Benefits:
- Safe schema evolution
- Can handle multiple event formats
- Easier migration of old data

---

## Summary

The Gappy database schema is designed with these principles:

1. **Event-Driven**: Append-only event log preserves complete history
2. **Denormalized**: Optimize for analytics read performance
3. **Flexible**: JSON fields and optional relations support evolution
4. **Privacy-Aware**: Clear PII separation enables compliance
5. **Performance**: Strategic indexes and partitioning support scale

**Key Takeaway**: The schema prioritizes **analytics flexibility** and **historical accuracy** over normalized perfection, which is ideal for a data-driven travel platform.
