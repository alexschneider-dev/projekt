import {
  test,
  expect,
  login,
} from "../support/fixtures";
import { ROUTES } from "@/testing/support/routes";
import { HTTP_STATUS } from "@/lib/http/status";
import {
  USER,
  SUPER_ADMIN,
} from "@/lib/auth/roles";
import { randomUUID } from "node:crypto";


test("Stellen-APIs benötigen eine Anmeldung", async ({ request }) => {
  expect((await request.get(ROUTES.jobsApi)).status()).toBe(HTTP_STATUS.UNAUTHORIZED);
  expect((await request.patch(ROUTES.jobsApi, { data: { id: 1 } })).status()).toBe(HTTP_STATUS.UNAUTHORIZED);
  expect((await request.get(ROUTES.jobGroupsApi)).status()).toBe(HTTP_STATUS.UNAUTHORIZED);
  expect((await request.patch(ROUTES.jobGroupsApi, { data: {} })).status()).toBe(HTTP_STATUS.UNAUTHORIZED);
  expect((await request.post(ROUTES.jobGroupsApi, { data: { url: "test" } })).status())
    .toBe(HTTP_STATUS.UNAUTHORIZED);
});

test("Stellenstatus ist PENDING als Standard und lässt sich setzen und filtern", async ({
  request,
  database,
  createAccount
}) => {
  const account = await createAccount();
  await login(request, account.email);
  const job = await database.jobListing.create({
    data: {
      userId: account.id,
      url: `https://example.test/jobs/${randomUUID()}`
    }
  });
  expect(job.status).toBe("PENDING");
  expect((await request.patch(ROUTES.jobsApi, { data: { id: job.id } })).status()).toBe(400);
  expect((await request.patch(ROUTES.jobsApi, {
    data: {
      id: job.id,
      status: "invalid"
    }
  })).status()).toBe(400);
  expect((await request.get(`${ROUTES.jobsApi}?status=invalid`)).status()).toBe(400);
  for (const status of [
    "BEWORBEN",
    "PASSEND",
    "NICHT_PASSEND",
    "AUSGELAUFEN",
    "PENDING",
    "PENDING"
  ]) {
    const response = await request.patch(ROUTES.jobsApi, {
      data: {
        id: job.id,
        status
      }
    });
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({
      id: job.id,
      url: job.url,
      status
    });
    const result = await (await request.get(`${ROUTES.jobsApi}?status=${status}`)).json();
    expect(result.items).toEqual([{
      id: job.id,
      url: job.url,
      status
    }]);
    expect(result.pendingTotal).toBe(status === "PENDING" ? 1 : 0);
  }
});

test("Stellen-API paginiert mit 100 Einträgen und prüft Seitennummern", async ({
  request,
  database,
  createAccount,
}) => {
  const account = await createAccount();
  await login(request, account.email);
  const marker = randomUUID();
  const urls = Array.from({ length: 101 }, (_, index) => `https://example.test/jobs/${marker}/${index}`);
  await database.jobListing.createMany({
    data: urls.map((url) => ({
      url,
      userId: account.id,
    }))
  });

  try {
    const first = await request.get(ROUTES.jobsApi);
    expect(first.status()).toBe(HTTP_STATUS.OK);
    const firstData = await first.json();
    expect(firstData.items).toHaveLength(100);
    expect(firstData.pageSize).toBe(100);
    const second = await (await request.get(`${ROUTES.jobsApi}?page=2`)).json();
    expect(second.items.length).toBeGreaterThan(0);
    const firstIds = new Set(firstData.items.map((item: { id: number }) => item.id));
    expect(second.items.every((item: { id: number }) => !firstIds.has(item.id))).toBe(true);
    expect((await request.get(`${ROUTES.jobsApi}?page=0`)).status()).toBe(HTTP_STATUS.BAD_REQUEST);
    const last = await (await request.get(`${ROUTES.jobsApi}?page=1000000`)).json();
    expect(last.page).toBe(last.pageCount);
  } finally {
    await database.jobListing.deleteMany({ where: { url: { in: urls } } });
  }
});

for (const role of [
  USER,
  SUPER_ADMIN,
]) {
  test(`Suchzeit für ${role}: standardmäßig aus, validiert und benutzerbezogen`, async ({
    request,
    database,
    createAccount,
  }) => {
    const account = await createAccount({ role });
    const other = await createAccount();
    expect((await request.patch(ROUTES.jobsImportApi, { data: { scheduleTime: "10:00" } })).status())
      .toBe(HTTP_STATUS.UNAUTHORIZED);
    await login(request, account.email);
    expect(await (await request.get(ROUTES.jobsImportApi)).json()).toMatchObject({
      scheduleTime: null,
      nextScheduledAt: null,
    });
    expect((await request.patch(ROUTES.jobsImportApi, { data: { scheduleTime: "25:00" } })).status())
      .toBe(HTTP_STATUS.BAD_REQUEST);
    expect((await request.patch(ROUTES.jobsImportApi, { data: {
      scheduleTime: "10:00",
      userId: other.id,
    } })).status()).toBe(HTTP_STATUS.BAD_REQUEST);
    const saved = await request.patch(ROUTES.jobsImportApi, { data: { scheduleTime: "10:00" } });
    expect(saved.status()).toBe(HTTP_STATUS.OK);
    const state = await saved.json();
    expect(state.scheduleTime).toBe("10:00");
    expect(new Date(state.nextScheduledAt).getTime()).toBeGreaterThan(Date.now());
    expect(await database.jobImportState.findUnique({ where: { userId: other.id } })).toMatchObject({
      scheduleTime: null,
      nextScheduledAt: null,
    });
    const disabled = await request.patch(ROUTES.jobsImportApi, { data: { scheduleTime: null } });
    expect(await disabled.json()).toMatchObject({
      scheduleTime: null,
      nextScheduledAt: null,
    });
    expect((await request.post(ROUTES.jobsImportApi)).status()).toBe(HTTP_STATUS.OK);
  });
}
