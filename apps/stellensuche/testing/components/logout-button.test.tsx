import {
  expect,
  it,
  vi,
} from "vitest";
import {
  render,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LogoutButton } from "@/components/auth/logout-button";
import { withBasePath } from "@/lib/constants/base-path";
import { ROUTES } from "@/lib/constants/routes";


const auth = vi.hoisted(() => ({
  useSession: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next-auth/react", () => auth);

it("wartet vor der Abmeldung auf die laufende Sitzungsabfrage", async () => {
  const user = userEvent.setup();
  auth.useSession.mockReturnValue({ status: "loading" });
  const { rerender } = render(<LogoutButton />);
  const button = screen.getByRole("button", { name: "Abmelden" });

  expect(button).toBeDisabled();
  await user.click(button);
  expect(auth.signOut).not.toHaveBeenCalled();

  auth.useSession.mockReturnValue({ status: "authenticated" });
  rerender(<LogoutButton />);
  await user.click(button);
  expect(auth.signOut).toHaveBeenCalledWith({ callbackUrl: withBasePath(ROUTES.login) });
});
