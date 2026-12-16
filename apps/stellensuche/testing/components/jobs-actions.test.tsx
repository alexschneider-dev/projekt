import {
  expect,
  it,
  vi,
} from "vitest";
import {
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { JobsActions } from "@/components/jobs/jobs-actions";
import type { JobsPageResult } from "@/lib/types/jobs";


vi.mock("@/hooks/jobs/use-job-availability", () => ({
  useJobAvailability: () => ({
    query: {},
    action: {},
  }),
}));
const apply = vi.fn();
vi.mock("@/hooks/jobs/use-jobs-query", () => ({
  useDeleteAllJobs: () => ({}),
  useApplyPage: () => ({ mutate: apply }),
}));
vi.mock("@/lib/query/use-app-mutation", () => ({ useAppMutation: () => ({}) }));

function actions(page: number, urls: string[]) {
  const result: JobsPageResult = {
    page,
    pageSize: 2,
    total: urls.length ? 3 : 0,
    pendingTotal: 3,
    pageCount: urls.length ? 2 : 1,
    sections: [],
    items: urls.map((url, id) => ({
      id: (page - 1) * 2 + id + 1,
      url,
      status: "PENDING",
    })),
  };

  return <JobsActions result={result} />;
}

it("exportiert nach Seiten- und Filterwechsel nur die angezeigten Links in Tabellenreihenfolge", () => {
  const first = "https://example.org/b?ort=München&typ=1,2";
  const second = "https://example.org/a%20b";
  const last = "https://example.org/c";
  const { rerender } = render(actions(1, [
    first,
    second,
  ]));
  const link = () => screen.getByRole("link", { name: /als CSV herunterladen/ });
  const csv = () => decodeURIComponent(link().getAttribute("href")!.split(",")[1] ?? "");

  const toggle = screen.getByText("Aktionen");
  const remove = screen.getByText("Alle Stellen löschen");
  expect(remove).not.toBeVisible();
  expect(screen.getByText(/als CSV herunterladen/)).not.toBeVisible();

  fireEvent.click(toggle);
  expect(remove).toBeVisible();
  expect(remove).not.toHaveClass("text-destructive");
  expect(screen.getByText("Alle Pending-Stellen prüfen")).toBeVisible();
  expect(screen.getByText("Bewerbungen aus CSV übernehmen")).toBeVisible();
  expect(link()).toHaveAttribute("download", "stellenlinks-seite-1.csv");
  expect(csv()).toBe(`\uFEFF"${first}"\r\n"${second}"\r\n`);

  rerender(actions(2, [last]));
  expect(link()).toHaveAttribute("download", "stellenlinks-seite-2.csv");
  expect(csv()).toBe(`\uFEFF"${last}"\r\n`);

  fireEvent.click(toggle);
  expect(remove).not.toBeVisible();
  fireEvent.click(toggle);
  rerender(actions(1, []));
  expect(screen.queryByRole("link", { name: /als CSV herunterladen/ })).not.toBeInTheDocument();
});

it("verwendet nach dem Seitenwechsel nur die aktuell sichtbaren IDs", () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  const { rerender } = render(actions(1, ["https://example.test/1"]));
  fireEvent.click(screen.getByText("Aktionen"));
  const button = screen.getByRole("button", { name: "Stellen dieser Seite als beworben markieren" });

  rerender(actions(2, ["https://example.test/3"]));
  fireEvent.click(button);
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining("auf Seite 2"));
  expect(apply).toHaveBeenCalledExactlyOnceWith({ ids: [3] });
  confirm.mockRestore();

  rerender(actions(1, []));
  expect(button).toBeDisabled();
});
