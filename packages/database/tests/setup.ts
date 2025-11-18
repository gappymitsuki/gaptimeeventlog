/**
 * Test Setup
 *
 * This file runs before all tests to set up the test environment.
 */

import { beforeAll, afterAll } from 'vitest';
import { prisma } from '../src/index';

beforeAll(async () => {
  // You might want to use a separate test database
  // For now, we'll just ensure the connection is ready
  await prisma.$connect();
});

afterAll(async () => {
  await prisma.$disconnect();
});
