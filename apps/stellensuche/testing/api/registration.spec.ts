import {
  test,
  expect,
  login,
} from "../support/fixtures";
import { ROUTES } from "@/testing/support/routes";
import { SUPER_ADMIN } from "@/lib/auth/roles";
import { HTTP_STATUS } from "@/lib/http/status";


test("Gleichzeitige Anfragen erlauben USER eine große und eine kleine Gruppe", async ({
  request,
  database,
  createAccount,
}) => {
  const user = await createAccount();
  await login(request, user.email);
  const endpoint = ROUTES.jobGroupsApi;
  const create = (title: string, template: string) => request.post(endpoint, {
    data: {
      title,
      template,
    },
  });

  for (const template of [
    "https://www.stepstone.de/jobs/test",
    "",
  ]) {
    const requests = await Promise.all(Array.from({ length: 3 }, (_, index) => create(String(index), template)));
    expect(requests.map(response => response.status()).sort()).toEqual([
      HTTP_STATUS.OK,
      HTTP_STATUS.CONFLICT,
      HTTP_STATUS.CONFLICT,
    ]);
    const group = await database.jobGroup.findFirstOrThrow({
      where: {
        userId: user.id,
        isScope: Boolean(template),
      },
    });
    expect(await (await create(group.title, template)).json()).toMatchObject({ created: false });
    await database.jobGroup.update({
      where: { id: group.id },
      data: { active: false },
    });
    expect((await create("Weitere", template)).status()).toBe(HTTP_STATUS.CONFLICT);
  }

  const superUser = await createAccount({ role: SUPER_ADMIN });
  await login(request, superUser.email);
  for (let index = 0; index < 2; index += 1) {
    expect((await create(String(index), "https://www.stepstone.de/jobs/test")).status()).toBe(HTTP_STATUS.OK);
    expect((await create(String(index), "")).status()).toBe(HTTP_STATUS.OK);
  }
});
