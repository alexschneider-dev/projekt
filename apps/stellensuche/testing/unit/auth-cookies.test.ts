// @vitest-environment node
import {
  afterEach,
  expect,
  it,
  vi,
} from "vitest";
import { TEST_ENV } from "../support/environment.mjs";


afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  {
    testBuild: "true",
    url: TEST_ENV.NEXTAUTH_URL,
    secure: false,
  },
  {
    testBuild: "false",
    url: TEST_ENV.NEXTAUTH_URL,
    secure: true,
  },
  {
    testBuild: "true",
    url: "https://example.test/stellensuche/api/auth",
    secure: true,
  },
  {
    testBuild: undefined,
    url: undefined,
    secure: true,
  },
])("Cookie-Schutz im Produktionsmodus mit Testbuild $testBuild und URL $url", async ({
  testBuild,
  url,
  secure,
}) => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_TEST_BUILD", testBuild);
  vi.stubEnv("NEXTAUTH_URL", url);

  const { authOptions } = await import("@/lib/auth/options");
  const { cookies } = authOptions;

  expect(cookies?.sessionToken?.name.startsWith("__Secure-")).toBe(secure);
  expect(cookies?.sessionToken?.options.secure).toBe(secure);
  expect(cookies?.csrfToken?.options.secure).toBe(secure);
  expect(cookies?.callbackUrl?.options.secure).toBe(secure);
});
