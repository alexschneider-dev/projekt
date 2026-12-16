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
import { JOB_STATUSES } from "@/lib/jobs/status";


const confirmed = { data: { confirmDeleteAll: true } };

for (const role of [
  USER,
  SUPER_ADMIN,
]) {
  test(`Alle Stellen löschen betrifft nur das angemeldete Konto (${role})`, async ({
    request,
    database,
    createAccount,
  }) => {
    const account = await createAccount({ role });
    const other = await createAccount();
    const userId = account.id;
    const where = { userId };
    await database.jobListing.createMany({
      data: JOB_STATUSES.flatMap(status => [
        userId,
        other.id,
      ].map(id => ({
        userId: id,
        status,
        url: `https://example.test/${status}`,
      }))),
    });
    const group = await database.jobGroup.create({
      data: {
        userId,
        title: "Java",
        isScope: false,
      },
    });
    const remove = () => request.delete(ROUTES.jobsApi, confirmed);

    expect((await remove()).status()).toBe(HTTP_STATUS.UNAUTHORIZED);
    await login(request, account.email);
    for (const data of [
      {},
      { confirmDeleteAll: false },
      {
        confirmDeleteAll: true,
        userId: other.id,
      },
    ]) {
      expect((await request.delete(ROUTES.jobsApi, { data })).status()).toBe(HTTP_STATUS.BAD_REQUEST);
    }

    await database.jobImportState.update({
      where,
      data: { requested: true },
    });
    expect((await remove()).status()).toBe(HTTP_STATUS.CONFLICT);
    await database.jobImportState.update({
      where,
      data: {
        requested: false,
        running: true,
      },
    });
    expect((await remove()).status()).toBe(HTTP_STATUS.CONFLICT);
    const schedule = await database.jobImportState.update({
      where,
      data: {
        running: false,
        scheduleTime: "08:00",
      },
    });
    await database.jobAvailability.create({
      data: {
        userId,
        nextAllowedAt: new Date(Date.now() + 60000),
        total: 1,
        jobIds: [],
      },
    });
    expect((await remove()).status()).toBe(HTTP_STATUS.CONFLICT);
    const check = await database.jobAvailability.update({
      where,
      data: { active: false },
    });

    expect(await database.jobListing.count({ where })).toBe(JOB_STATUSES.length);
    const response = await remove();
    expect(response.status()).toBe(HTTP_STATUS.OK);
    expect(await response.json()).toEqual({ count: JOB_STATUSES.length });
    expect(await database.jobListing.count({ where })).toBe(0);
    expect(await database.jobListing.count({ where: { userId: other.id } })).toBe(JOB_STATUSES.length);
    expect(await database.jobGroup.findUnique({ where: { id: group.id } })).toEqual(group);
    expect(await database.jobImportState.findUnique({ where })).toEqual(schedule);
    expect(await database.jobAvailability.findUnique({ where })).toEqual(check);
    expect(await (await remove()).json()).toEqual({ count: 0 });
  });
}
