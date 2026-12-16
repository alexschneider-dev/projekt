import {
  test,
  expect,
  login,
} from "../support/fixtures";
import { ROUTES } from "@/testing/support/routes";
import { HTTP_STATUS } from "@/lib/http/status";


test("Die Sammelaktion ändert nur eigene Stellen und lässt sich gefahrlos wiederholen", async ({
  request,
  database,
  createAccount,
}) => {
  const account = await createAccount();
  const other = await createAccount();
  const jobs = await database.jobListing.createManyAndReturn({
    data: [
      account,
      other,
    ].map(({ id }) => ({
      userId: id,
      url: "https://example.test/angebot",
      status: "NICHT_PASSEND" as const,
    })),
  });
  const ids = jobs.map(job => job.id);
  const apply = () => request.post(ROUTES.jobsApi, { data: { ids } });

  expect((await apply()).status()).toBe(HTTP_STATUS.UNAUTHORIZED);
  await login(request, account.email);
  for (const data of [
    { ids: [] },
    { ids: [0] },
    { ids: Array.from({ length: 101 }, (_, index) => index + 1) },
    {
      ids,
      userId: other.id,
    },
  ]) {
    expect((await request.post(ROUTES.jobsApi, { data })).status()).toBe(HTTP_STATUS.BAD_REQUEST);
  }

  expect(await (await apply()).json()).toEqual({ count: 1 });
  expect(await (await apply()).json()).toEqual({ count: 0 });
  const updated = await database.jobListing.findMany({ where: { id: { in: ids } } });
  expect(updated.find(job => job.userId === account.id)?.status).toBe("BEWORBEN");
  expect(updated.find(job => job.userId === other.id)?.status).toBe("NICHT_PASSEND");
});
