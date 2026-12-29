import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { listedProjects } from "@/lib/catalog";

const privateProjects = listedProjects().filter((project) => project.private);

type ActivityResponse = {
  source: string;
  repos: Array<{ slug: string; private: boolean; href: string }>;
  lines: Array<{ slug: string; private: boolean }>;
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/activity", () => {
  it("returns public fixture activity without private repos or lines", async () => {
    vi.stubEnv("ACTIVITY_USE_FIXTURES", "1");

    const response = await GET();
    const body = (await response.json()) as ActivityResponse;
    const json = JSON.stringify(body);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(body.source).toBe("fixture");
    expect(body.repos.length).toBeGreaterThan(0);
    expect(body.repos.every((repo) => !repo.private)).toBe(true);
    expect(body.lines.every((line) => !line.private)).toBe(true);

    for (const project of privateProjects) {
      expect(json, project.slug).not.toContain(`"slug":"${project.slug}"`);
      expect(json, project.slug).not.toContain(`/projects/${project.slug}`);
      expect(json, project.slug).not.toContain(
        `https://github.com/${project.repoOwner}/${project.repoName}`
      );
    }
  });
});