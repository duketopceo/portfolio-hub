import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/github-app", () => ({
  getGithubAccessToken: async () => null,
}));

import { fetchReadme } from "./github";
import { prepareReadmeHtml } from "./readme-html";
import { scrubEmails } from "./readme-scrub";

const fixturePath = join(
  process.cwd(),
  "tests",
  "fixtures",
  "orchestral-readme.html",
);
const fixtureHtml = readFileSync(fixturePath, "utf8");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fixture-mode README", () => {
  it("loads only the committed Orchestral README without a network request", async () => {
    vi.stubEnv("ACTIVITY_USE_FIXTURES", "1");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const readme = await fetchReadme("orchestral", "duketopceo", [
      "Orchestral",
    ]);

    expect(readme).toContain("Eval harness for testing orchestrator");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(await fetchReadme("argus", "duketopceo", ["Argus"])).toBeNull();
    expect(
      await fetchReadme("orchestral", "someone-else", ["Orchestral"]),
    ).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("runs the fixture through the normal sanitize and email-scrub pipeline", async () => {
    vi.stubEnv("ACTIVITY_USE_FIXTURES", "1");

    const readme = await fetchReadme("orchestral", "duketopceo", [
      "Orchestral",
    ]);
    const expected = scrubEmails(
      prepareReadmeHtml(fixtureHtml, {
        owner: "duketopceo",
        repo: "orchestral",
        branch: "main",
        readmePath: "README.md",
        projectNames: ["orchestral", "Orchestral"],
      }),
    );

    expect(readme).toBe(expected);
    expect(readme).toContain(
      'href="https://github.com/duketopceo/orchestral/blob/main/LICENSE"',
    );
    expect(readme).toContain("14 of 16 passes for under two cents");
  });
});
