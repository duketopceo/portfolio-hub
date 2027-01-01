import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { listedProjects } from "@/lib/catalog";

const privateProjects = listedProjects().filter((project) => project.private);

type TimelineResponse = {
  slug: string;
  displayName: string;
  private: boolean;
  headline: string;
  items: unknown[];
  days: unknown[];
  source: string;
  repoName?: string;
  repoOwner?: string;
  stars?: number;
  forks?: number;
  openIssues?: number;
};

function requestFor(slug: string) {
  return GET(new Request(`https://portfolio.test/api/activity/${slug}`), {
    params: Promise.resolve({ slug }),
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/activity/[slug]", () => {
  it("keeps the 200 JSON contract with a private-safe empty payload for all eleven private fixtures", async () => {
    vi.stubEnv("ACTIVITY_USE_FIXTURES", "1");

    expect(privateProjects).toHaveLength(11);
    for (const project of privateProjects) {
      const response = await requestFor(project.slug);
      const body = (await response.json()) as TimelineResponse;
      const json = JSON.stringify(body);

      expect(response.status, project.slug).toBe(200);
      expect(response.headers.get("content-type"), project.slug).toContain(
        "application/json"
      );
      expect(body, project.slug).toMatchObject({
        slug: project.slug,
        displayName: project.displayName,
        private: true,
        items: [],
        days: [],
        source: "empty",
      });
      expect(body.headline, project.slug).toContain("Private source");
      expect(body, project.slug).not.toHaveProperty("repoName");
      expect(body, project.slug).not.toHaveProperty("repoOwner");
      expect(body, project.slug).not.toHaveProperty("stars");
      expect(body, project.slug).not.toHaveProperty("forks");
      expect(body, project.slug).not.toHaveProperty("openIssues");
      expect(json, project.slug).not.toContain(
        `https://github.com/${project.repoOwner}/${project.repoName}`
      );
    }
  });

  it("preserves public fixture activity", async () => {
    vi.stubEnv("ACTIVITY_USE_FIXTURES", "1");

    const response = await requestFor("kurultai");
    const body = (await response.json()) as TimelineResponse;

    expect(response.status).toBe(200);
    expect(body.private).toBe(false);
    expect(body.source).toBe("fixture");
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.days.length).toBeGreaterThan(0);
  });

  it("returns 404 for an unknown slug", async () => {
    vi.stubEnv("ACTIVITY_USE_FIXTURES", "1");

    const response = await requestFor("not-a-real-project");

    expect(response.status).toBe(404);
  });
});