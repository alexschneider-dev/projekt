import {
  test,
  expect,
  login,
} from "../support/fixtures";
import { ROUTES } from "@/testing/support/routes";


test("Alle Stellen löschen erfordert eine Bestätigung und schließt ausgefilterte Stellen ein", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount();
  const userId = account.id;
  await login(page.request, account.email);
  await database.jobListing.createMany({
    data: [
      {
        userId,
        url: "https://example.test/offen",
      },
      {
        userId,
        url: "https://example.test/beworben",
        status: "BEWORBEN",
      },
    ],
  });

  await page.goto(`${ROUTES.jobs}?status=PENDING`);
  const button = page.getByRole("button", { name: "Alle Stellen löschen" });
  await expect(page.getByText("Pending: 1", { exact: true })).toBeVisible();
  await expect(button).toBeHidden();
  await page.getByText("Aktionen", { exact: true }).click();
  page.once("dialog", dialog => dialog.dismiss());
  await button.click();
  expect(await database.jobListing.count({ where: { userId } })).toBe(2);

  page.once("dialog", dialog => dialog.accept());
  await button.click();
  await expect(page.getByText("2 Stellen gelöscht.")).toBeVisible();
  await expect(page.getByText("Pending: 0", { exact: true })).toBeVisible();
  await expect(page.getByText("Keine Stellen für diese Auswahl.")).toBeVisible();
  expect(await database.jobListing.count({ where: { userId } })).toBe(0);
});
