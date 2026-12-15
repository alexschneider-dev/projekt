import {
  test,
  expect,
  login,
} from "../support/fixtures";
import { SUPER_ADMIN } from "@/lib/auth/roles";
import { HTTP_STATUS } from "@/lib/http/status";
import { ROUTES } from "@/testing/support/routes";


test("Kombinationsabrufe sind geschützt und kontogebunden", async ({
  request,
  database,
  createAccount,
}) => {
  const endpoint = ROUTES.jobCombinationResultsApi;
  expect((await request.get(endpoint)).status()).toBe(HTTP_STATUS.UNAUTHORIZED);
  const regular = await createAccount();
  await login(request, regular.email);
  expect((await request.get(endpoint)).status()).toBe(HTTP_STATUS.OK);

  const owner = await createAccount({ role: SUPER_ADMIN });
  const userId = owner.id;
  const scope = await database.jobGroup.create({
    data: {
      userId,
      title: "Region",
      isScope: true,
      template: "https://www.stepstone.de/jobs/test",
    },
  });
  const terms = await database.jobGroup.createManyAndReturn({
    data: Array.from({ length: 26 }, (_, index) => ({
      userId,
      title: String(index),
      isScope: false,
    })),
  });
  await database.jobCombinationResult.createMany({
    data: terms.map(term => ({
      userId,
      termId: term.id,
      scopeId: scope.id,
      lastFetchedAt: new Date(),
      lastScannedCount: 0,
      lastResultCount: 0,
      lastScannedPages: 1,
      lastTotalPages: 1,
      lastScanComplete: true,
    })),
  });

  await login(request, owner.email);
  expect((await request.get(endpoint + "?page=0")).status()).toBe(HTTP_STATUS.BAD_REQUEST);
  const results = await (await request.get(endpoint + "?page=2")).json();
  expect(results.total).toBe(26);
  expect(results.items).toHaveLength(1);

  const other = await createAccount({ role: SUPER_ADMIN });
  await login(request, other.email);
  expect((await (await request.get(endpoint)).json()).items).toEqual([]);
});
