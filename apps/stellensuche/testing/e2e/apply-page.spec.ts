import {
  test,
  expect,
  login,
} from "../support/fixtures";
import { ROUTES } from "@/testing/support/routes";
import { SUPER_ADMIN } from "@/lib/auth/roles";


test("Nur die gefilterte zweite Seite als beworben markieren", async ({
  page,
  database,
  createAccount,
}) => {
  const account = await createAccount({ role: SUPER_ADMIN });
  const userId = account.id;
  await login(page.request, account.email);
  await database.jobListing.createMany({
    data: Array.from({ length: 103 }, (_, index) => ({
      userId,
      url: `https://example.test/stelle/${index}`,
      status: index === 102 ? "AUSGELAUFEN" : "PENDING",
      createdAt: new Date(1700000000000 + index * 1000),
    })),
  });

  await page.goto(`${ROUTES.jobs}?status=PENDING&page=2`);
  await expect(page.locator("td a")).toHaveCount(2);
  await expect(page.getByText("102 Stellen", { exact: true })).toBeVisible();
  await expect(page.getByText("Seite 2 von 2 · 102 Stellen", { exact: true })).toBeVisible();
  await page.getByText("Aktionen", { exact: true }).click();
  const button = page.getByRole("button", { name: "Stellen dieser Seite als beworben markieren" });
  page.once("dialog", dialog => dialog.dismiss());
  await button.click();
  const applied = () => database.jobListing.findMany({
    where: {
      userId,
      status: "BEWORBEN",
    },
    select: { url: true },
    orderBy: { url: "asc" },
  });
  expect(await applied()).toEqual([]);

  page.once("dialog", dialog => dialog.accept());
  await button.click();
  await expect(page.getByText("2 Stellen als beworben markiert.")).toBeVisible();
  await expect(page.locator("td a")).toHaveCount(100);
  await expect(page.getByText("100 Stellen", { exact: true })).toBeVisible();
  expect(await applied()).toEqual([
    { url: "https://example.test/stelle/0" },
    { url: "https://example.test/stelle/1" },
  ]);
});
