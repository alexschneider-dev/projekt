import {
  test,
  expect,
  login,
} from "../support/fixtures";
import { SUPER_ADMIN } from "@/lib/auth/roles";
import { randomUUID } from "node:crypto";
import { ROUTES } from "@/testing/support/routes";
import { HTTP_STATUS } from "@/lib/http/status";


function upload(content: string) {
  return {
    multipart: {
      file: {
        name: "stellen.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(content),
      },
    },
  };
}

test("CSV-Abgleich benötigt eine Anmeldung", async ({ request }) => {
  expect((await request.post(ROUTES.jobsCsvApi, upload("URL"))).status()).toBe(HTTP_STATUS.UNAUTHORIZED);
});

test("CSV setzt nur vorhandene Stellen auf BEWORBEN und lehnt ungültige Dateien ab", async ({
  request,
  database,
  createAccount,
}) => {
  const account = await createAccount();
  await login(request, account.email);
  const marker = randomUUID();
  const fresh = `https://www.stepstone.de/stellenangebote--${marker}-1-inline.html`;
  const marked = `https://www.stepstone.de/stellenangebote--${marker}-2-inline.html`;
  const unsuitable = `https://www.stepstone.de/stellenangebote--${marker}-4-inline.html`;
  const expired = `https://www.stepstone.de/stellenangebote--${marker}-5-inline.html`;
  const unknown = `https://www.stepstone.de/stellenangebote--${marker}-3-inline.html`;
  await database.jobListing.createMany({
    data: [
      {
        url: fresh,
        userId: account.id
      },
      {
        userId: account.id,
        url: marked,
        status: "BEWORBEN",
      },
      {
        userId: account.id,
        url: unsuitable,
        status: "NICHT_PASSEND"
      },
      {
        userId: account.id,
        url: expired,
        status: "AUSGELAUFEN"
      },
    ],
  });

  try {
    expect((await request.post(ROUTES.jobsCsvApi, upload(`${fresh}\nungültig`))).status())
      .toBe(HTTP_STATUS.BAD_REQUEST);
    expect((await database.jobListing.findUniqueOrThrow({
      where: {
        userId_url: {
          userId: account.id,
          url: fresh
        }
      }
    })).status).toBe("PENDING");
    const csv = `URL\n"${fresh}?tracking=1"\n${fresh}\n${marked}\n${unsuitable}\n${expired}\n${unknown}`;
    const response = await request.post(ROUTES.jobsCsvApi, upload(csv));
    expect(response.status()).toBe(HTTP_STATUS.OK);
    expect(await response.json()).toEqual({
      applied: 3,
      alreadyApplied: 1,
      notFound: 1,
      duplicates: 1,
    });
    expect((await database.jobListing.findUniqueOrThrow({
      where: {
        userId_url: {
          userId: account.id,
          url: fresh
        }
      }
    })).status).toBe("BEWORBEN");
    expect(await database.jobListing.findUnique({
      where: {
        userId_url: {
          userId: account.id,
          url: unknown
        }
      }
    })).toBeNull();
    expect(await database.jobListing.count({
      where: {
        userId: account.id,
        status: "BEWORBEN"
      }
    })).toBe(4);
    const repeated = await request.post(ROUTES.jobsCsvApi, upload(csv));
    expect(await repeated.json()).toMatchObject({
      applied: 0,
      alreadyApplied: 4,
    });
  } finally {
    await database.jobListing.deleteMany({ where: { url: { contains: marker } } });
  }
});

test("Kleine Gruppen aus CSV bleiben bei parallelen Importen eindeutig und kontogetrennt", async ({
  request,
  database,
  createAccount,
}) => {
  const endpoint = ROUTES.jobGroupsCsvApi;
  const file = upload("Suchgruppe\n+Java +Spring\n+JAVA   +Spring\n+Python +FastAPI");
  expect((await request.post(endpoint, file)).status()).toBe(HTTP_STATUS.UNAUTHORIZED);
  const other = await createAccount();
  await login(request, other.email);
  expect((await request.post(endpoint, file)).status()).toBe(HTTP_STATUS.FORBIDDEN);

  const account = await createAccount({ role: SUPER_ADMIN });
  await login(request, account.email);
  const userId = account.id;
  await database.jobGroup.createMany({
    data: [
      {
        userId,
        title: "+java +spring",
        isScope: false,
        active: false,
      },
      {
        userId: other.id,
        title: "+Python +FastAPI",
        isScope: false,
      },
    ],
  });
  const invalid = upload("Python\nA,B");
  expect((await request.post(endpoint, invalid)).status()).toBe(HTTP_STATUS.BAD_REQUEST);
  const results = await Promise.all([
    request.post(endpoint, file),
    request.post(endpoint, file),
  ]);
  const counts = await Promise.all(results.map(response => response.json()));
  expect(counts).toContainEqual({
    created: 1,
    existing: 1,
    duplicates: 1,
  });
  expect(counts).toContainEqual({
    created: 0,
    existing: 2,
    duplicates: 1,
  });
  const single = await request.post(ROUTES.jobGroupsApi, {
    data: {
      title: "+python   +fastapi",
      template: "",
    },
  });
  expect(await single.json()).toEqual({ created: false });
  const groups = await database.jobGroup.findMany({
    where: { userId },
    orderBy: { id: "asc" },
  });
  expect(groups).toHaveLength(2);
  expect(groups[0]).toMatchObject({
    title: "+java +spring",
    active: false,
  });
  expect(groups[1]).toMatchObject({
    title: "+Python +FastAPI",
    active: true,
    isScope: false,
  });
});
