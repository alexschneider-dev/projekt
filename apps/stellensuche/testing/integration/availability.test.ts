import { randomUUID } from "node:crypto";
import pg from "pg";
import {
  expect,
  test,
  vi,
} from "vitest";
import { prisma } from "@/lib/prisma";
import {
  getAvailability,
  startAvailability,
  stopAvailability,
} from "@/lib/jobs/availability";
import { checkNextListing } from "@/scripts/jobs/availability.mjs";
import { TEST_DATABASE_URL } from "../support/environment.mjs";


test("Die Prüfung isoliert Konten, bündelt Starts und respektiert Änderungen und Stopps", async () => {
  expect(process.env.DATABASE_URL).toBe(TEST_DATABASE_URL);
  const lock = new pg.Client({ connectionString: TEST_DATABASE_URL });
  await lock.connect();

  const userId = randomUUID();
  const other = randomUUID();
  const url = "https://www.stepstone.de/stellenangebote--Test--1-inline.html";
  const expired = async () => "<h1>Diese Stelle ist nicht mehr verfügbar</h1>";
  const accounts = [
    userId,
    other,
  ];

  try {
    await prisma.user.createMany({
      data: accounts.map(id => ({
        id,
        email: id + "@example.test",
        passwordHash: "",
      })),
    });
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-28T22:59:59Z"));
    expect(await startAvailability(userId)).toEqual({ started: false });
    expect((await getAvailability(userId)).state).toBeNull();

    await prisma.jobListing.createMany({
      data: [
        {
          userId,
          url,
        },
        {
          userId: other,
          url,
        },
        {
          userId,
          url: url.replace("1-", "2-"),
          status: "NICHT_PASSEND",
        },
      ],
    });

    const results = await Promise.all([
      startAvailability(userId),
      startAvailability(userId),
    ]);
    expect(results.filter(result => result.started)).toHaveLength(1);
    expect((await getAvailability(userId)).state).toMatchObject({
      total: 1,
      waitMs: 1000,
    });
    expect((await getAvailability(other)).state).toBeNull();

    await checkNextListing(prisma, lock, async () => {
      await stopAvailability(userId);
      expect(await startAvailability(userId)).toEqual({ started: false });
      vi.setSystemTime(new Date("2026-03-28T23:00:00Z"));
      expect(await startAvailability(userId)).toEqual({ started: true });

      return expired();
    });
    expect((await getAvailability(userId)).state).toMatchObject({
      processed: 0,
      waitMs: 23 * 60 * 60 * 1000,
    });

    const job = {
      userId,
      url,
    };
    await checkNextListing(prisma, lock, async () => {
      await prisma.jobListing.updateMany({
        where: job,
        data: { status: "BEWORBEN" },
      });

      return expired();
    });
    expect((await getAvailability(userId)).state?.expired).toBe(0);
    expect((await prisma.jobListing.findFirstOrThrow({ where: job })).status).toBe("BEWORBEN");

    await prisma.jobListing.updateMany({
      where: job,
      data: { status: "PENDING" },
    });
    vi.setSystemTime(new Date("2026-03-29T21:59:59Z"));
    expect(await startAvailability(userId)).toEqual({ started: false });
    vi.setSystemTime(new Date("2026-03-29T22:00:00Z"));
    expect(await startAvailability(userId)).toEqual({ started: true });
    await checkNextListing(prisma, lock, expired);
    expect((await getAvailability(userId)).state).toMatchObject({
      active: false,
      processed: 1,
      expired: 1,
    });
    expect((await prisma.jobListing.findFirstOrThrow({ where: job })).status).toBe("AUSGELAUFEN");
    expect((await prisma.jobListing.findFirstOrThrow({ where: { userId: other } })).status).toBe("PENDING");

    expect(await startAvailability(other)).toEqual({ started: true });
    const blocked = async () => {
      throw { httpStatus: 429 };
    };
    await expect(checkNextListing(prisma, lock, blocked)).rejects.toMatchObject({ httpStatus: 429 });
    expect((await getAvailability(other)).state).toMatchObject({
      active: false,
      blocked: true,
      expired: 0,
    });
    expect((await prisma.jobListing.findFirstOrThrow({ where: { userId: other } })).status).toBe("PENDING");
    expect(await startAvailability(other)).toEqual({ started: false });
  } finally {
    vi.useRealTimers();
    await lock.end();
    await prisma.jobListing.deleteMany({ where: { userId: { in: accounts } } });
    await prisma.user.deleteMany({ where: { id: { in: accounts } } });
    await prisma.$disconnect();
  }
});
