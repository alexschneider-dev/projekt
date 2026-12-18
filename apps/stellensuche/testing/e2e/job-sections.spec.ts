import {
  test,
  expect,
  login,
} from "../support/fixtures";
import { ROUTES } from "@/testing/support/routes";
import { SUPER_ADMIN } from "@/lib/auth/roles";
import { saveNewUrls } from "../../scripts/jobs/import.mjs";


test("Trefferart bleibt an Bereich und Suchbegriff gebunden", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount({ role: SUPER_ADMIN });
  const userId = account.id;
  await login(page.request, account.email);
  const scope = (title: string) => database.jobGroup.create({
    data: {
      userId,
      title,
      isScope: true,
      template: "https://www.stepstone.de/jobs/in-ulm",
    },
  });
  const ulm = await scope("Ulm");
  const remote = await scope("Remote");
  const java = await database.jobGroup.create({ data: { userId, title: "Java", isScope: false } });
  const python = await database.jobGroup.create({ data: { userId, title: "Python", isScope: false } });
  const link = (id: number) => "https://www.stepstone.de/stellenangebote--Test--" + id + "-inline.html";
  const record = (area: number, term: number, id: number, section?: string) =>
    saveNewUrls(database, [link(id)], userId, undefined, area, term, section ? new Map([[link(id), section]]) : undefined);
  await record(ulm.id, java.id, 100);
  await record(ulm.id, java.id, 100, "regional");
  await record(ulm.id, java.id, 100);
  await record(remote.id, java.id, 100, "main");
  await record(ulm.id, python.id, 100, "semantic");
  await record(ulm.id, java.id, 101, "main");
  await record(ulm.id, java.id, 102);
  await saveNewUrls(database, [link(103)], userId);

  await page.goto(ROUTES.jobs);
  const sections = page.getByRole("combobox", { name: "Trefferart" });
  const links = page.locator("td a");
  await expect(links).toHaveCount(4);
  await sections.selectOption("unknown");
  await expect(links).toHaveCount(2);
  await sections.selectOption("");
  await page.getByRole("combobox", { name: "Große Gruppe" }).selectOption(String(ulm.id));
  await page.getByRole("combobox", { name: "Kleine Gruppe" }).selectOption(String(java.id));
  await expect(sections.locator('option[value="semantic"]')).toHaveCount(0);
  await sections.selectOption("main");
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveAttribute("href", link(101));
  await sections.selectOption("regional");
  await expect(links.first()).toHaveAttribute("href", link(100));
  await expect(page).toHaveURL(({ searchParams }) =>
    searchParams.get("scope") === String(ulm.id)
    && searchParams.get("term") === String(java.id)
    && searchParams.get("section") === "regional"
  );

  await page.reload();
  await expect(sections).toHaveValue("regional");
  await expect(links.first()).toHaveAttribute("href", link(100));
});
