"use client";

import { withBasePath } from "@/lib/constants/base-path";
import { ROUTES } from "@/lib/constants/routes";
import {
  signOut,
  useSession,
} from "next-auth/react";
import { Button } from "@/components/ui/button";


export function LogoutButton() {
  const { status } = useSession();

  // Eine noch laufende Sitzungsabfrage könnte das Cookie nach der Abmeldung erneut setzen.
  return (
    <Button
      variant="outline"
      disabled={status === "loading"}
      onClick={() => void signOut({ callbackUrl: withBasePath(ROUTES.login) })}
    >
      Abmelden
    </Button>
  );
}
