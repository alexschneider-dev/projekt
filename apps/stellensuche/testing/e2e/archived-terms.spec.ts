import {
  test,
  expect,
  login,
} from "../support/fixtures";
import { ROUTES } from "@/testing/support/routes";
import { SUPER_ADMIN } from "@/lib/auth/roles";
import { HTTP_STATUS } from "@/lib/http/status";
import { saveNewUrls } from "../../scripts/jobs/import.mjs";


test("Archivierte Suchbegriffe bleiben mit genau ihren Suchbereichen filterbar", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount({ role: SUPER_ADMIN });
  const userId = account.id;
  const other = await createAccount();
  await login(page.request, account.email);
  const scope = (title: string) => database.jobGroup.create({
    data: {
      userId,
      title,
      isScope: true,
      template: "https://www.stepstone.de/jobs/in-ulm",
    },
  });
  const term = (title: string, owner = userId) => database.jobGroup.create({
    data: {
      userId: owner,
      title,
      isScope: false,
    },
  });
  const ulm = await scope("Ulm");
  const remote = await scope("Remote");
  const java = await term("Java");
  const react = await term("React");
  const foreign = await term("Python", other.id);
  for (const id of [
    foreign.id,
    ulm.id,
  ]) {
    const response = await page.request.patch(ROUTES.jobGroupsApi, {
      data: {
        id,
        archived: true,
      },
    });
    expect(response.status()).toBe(HTTP_STATUS.NOT_FOUND);
  }

  const url = "https://www.stepstone.de/stellenangebote--Test--200-inline.html";
  const second = "https://www.stepstone.de/stellenangebote--Test--201-inline.html";
  await saveNewUrls(
    database,
    [url],
    userId,
    undefined,
    ulm.id,
    java.id
  );
  await saveNewUrls(
    database,
    [
      url,
      second,
    ],
    userId,
    undefined,
    remote.id,
    react.id
  );

  await page.goto(ROUTES.jobSearches);
  await page.getByText("Kleine Gruppen · Suchbegriffe", { exact: true }).click();
  const archive = page.getByRole("button", { name: "Archivieren" });
  await expect(archive).toHaveCount(2);
  await archive.first().click();
  await expect(page.getByText(/= 2 Kombinationen/)).toBeVisible();
  await expect(archive).toHaveCount(1);
  const toggle = page.getByRole("button", {
    name: "Java",
    exact: true,
  });
  await expect(toggle).toHaveCount(0);
  const activate = await page.request.patch(ROUTES.jobGroupsApi, {
    data: {
      id: java.id,
      active: true,
    },
  });
  expect(activate.status()).toBe(HTTP_STATUS.NOT_FOUND);

  await page.goto(ROUTES.jobs);
  const terms = page.getByRole("combobox", { name: "Kleine Gruppe" });
  const scopes = page.getByRole("combobox", { name: "Große Gruppe" });
  const links = page.locator("td a");
  await terms.selectOption({ label: "Java (archiviert)" });
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveAttribute("href", url);
  await scopes.selectOption({ label: "Remote" });
  await expect(page.getByText("Keine Stellen für diese Auswahl.")).toBeVisible();
  await page.reload();
  await expect(terms).toHaveValue(String(java.id));
  await expect(links).toHaveCount(0);
  await scopes.selectOption({ label: "Ulm" });
  await expect(links).toHaveCount(1);

  await page.goto(ROUTES.jobSearches);
  await page.getByText("Kleine Gruppen · Suchbegriffe", { exact: true }).click();
  await page.getByText("Archivierte Gruppen (1)").click();
  await page.getByRole("button", { name: "Wiederherstellen · Java" }).click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(page.getByText(/= 4 Kombinationen/)).toBeVisible();
});
