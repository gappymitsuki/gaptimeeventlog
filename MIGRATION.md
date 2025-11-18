# Database Migration Commands for GapEvent Schema Updates

## Overview
The GapEvent schema has been extended with new fields for device tracking and traffic attribution:
- `deviceType` (enum: MOBILE, DESKTOP, TABLET, OTHER)
- `osFamily` (string, optional)
- `referrer` (string, optional)
- `partnerId` (optional relation to Partner)

Plus new composite indexes for analytics optimization.

## Migration Commands

### Development Environment

```bash
# 1. Generate Prisma client with new types
pnpm db:generate

# 2. Push schema changes to database (for development)
pnpm db:push

# This will:
# - Add the DeviceType enum
# - Add new columns to gap_events table
# - Add new indexes
# - Set default value for deviceType = OTHER
```

### Production Environment

```bash
# 1. Create a new migration
pnpm --filter database prisma migrate dev --name add_device_and_attribution_fields

# This creates a migration file in packages/database/prisma/migrations/

# 2. Review the generated migration SQL
# Make sure it includes:
# - CREATE TYPE "DeviceType" AS ENUM (...)
# - ALTER TABLE "gap_events" ADD COLUMN "deviceType" ...
# - ALTER TABLE "gap_events" ADD COLUMN "osFamily" ...
# - ALTER TABLE "gap_events" ADD COLUMN "referrer" ...
# - ALTER TABLE "gap_events" ADD COLUMN "partnerId" ...
# - CREATE INDEX statements for new composite indexes

# 3. Apply migration to production
pnpm --filter database prisma migrate deploy

# 4. Generate Prisma client
pnpm db:generate
```

## Expected Migration SQL

The migration will generate SQL similar to:

```sql
-- CreateEnum
CREATE TYPE "DeviceType" AS ENUM ('MOBILE', 'DESKTOP', 'TABLET', 'OTHER');

-- AlterTable
ALTER TABLE "gap_events"
  ADD COLUMN "deviceType" "DeviceType" NOT NULL DEFAULT 'OTHER',
  ADD COLUMN "osFamily" TEXT,
  ADD COLUMN "referrer" TEXT,
  ADD COLUMN "partnerId" TEXT;

-- AddForeignKey
ALTER TABLE "gap_events"
  ADD CONSTRAINT "gap_events_partnerId_fkey"
  FOREIGN KEY ("partnerId")
  REFERENCES "partners"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "gap_events_partnerId_idx" ON "gap_events"("partnerId");
CREATE INDEX "gap_events_createdAt_eventType_idx" ON "gap_events"("createdAt", "eventType");
CREATE INDEX "gap_events_areaCode_createdAt_idx" ON "gap_events"("areaCode", "createdAt");
CREATE INDEX "gap_events_partnerId_createdAt_idx" ON "gap_events"("partnerId", "createdAt");
CREATE INDEX "gap_events_deviceType_createdAt_idx" ON "gap_events"("deviceType", "createdAt");
```

## Data Backfill (Optional)

If you have existing gap_events data, you may want to backfill some fields:

```sql
-- All existing events default to deviceType = OTHER (already set by migration)

-- Optionally, you could infer device type from uiContext if it contains that data:
UPDATE gap_events
SET deviceType =
  CASE
    WHEN uiContext->>'platform' = 'iOS' THEN 'MOBILE'::DeviceType
    WHEN uiContext->>'platform' = 'Android' THEN 'MOBILE'::DeviceType
    WHEN uiContext->>'deviceType' = 'mobile' THEN 'MOBILE'::DeviceType
    WHEN uiContext->>'deviceType' = 'desktop' THEN 'DESKTOP'::DeviceType
    WHEN uiContext->>'deviceType' = 'tablet' THEN 'TABLET'::DeviceType
    ELSE 'OTHER'::DeviceType
  END
WHERE uiContext IS NOT NULL
  AND deviceType = 'OTHER';

-- Backfill osFamily if available in uiContext:
UPDATE gap_events
SET osFamily = uiContext->>'osFamily'
WHERE uiContext IS NOT NULL
  AND uiContext ? 'osFamily'
  AND osFamily IS NULL;
```

## Verification

After migration, verify the changes:

```bash
# Open Prisma Studio to inspect the schema
pnpm db:studio

# Or query directly:
psql $DATABASE_URL -c "\\d gap_events"
psql $DATABASE_URL -c "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'gap_events';"
psql $DATABASE_URL -c "\\dT DeviceType"
```

## Rollback (if needed)

If you need to rollback:

```bash
# For development (WARNING: loses data)
# Manually remove the columns and revert schema.prisma, then:
pnpm db:push --force-reset

# For production
# Create a down migration manually or restore from backup
```

## Notes

- **Breaking changes**: None - all new fields are optional or have defaults
- **Index creation**: May take time on large tables (do during maintenance window)
- **Existing events**: Will have `deviceType = OTHER` by default
- **Client updates**: After migration, update `@gappy/database` and regenerate types
