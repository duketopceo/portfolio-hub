import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { listedProjects } from "@/lib/catalog";

const privateProjects = listedProjects().filter((project) => project.private);

type ReposResponse = {
  count: number;
  projects: Array<{
    slug: string;
    name: string;
    stars: number;
    forks: number;
    openIssues: number;
    lastUpdated: string;
    liveUrl: string | null;
  }>;
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/repos", () => {
  it("omits all eleven private entries and their repository metadata", async () => {
    vi.stubEnv("ACTIVITY_USE_FIXTURES", "1");

    const response = await GET();
    const body = (await response.json()) as ReposResponse;
    const json = JSON.stringify(body);
    const slugs = new Set(body.projects.map((project) => project.slug));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(body.count).toBe(body.projects.length);
    expect(privateProjects).toHaveLength(11);

    for (const project of privateProjects) {
      expect(slugs.has(project.slug), project.slug).toBe(false);
      expect(json, project.slug).not.toContain(`"slug":"${project.slug}"`);
      expect(json, project.slug).not.toContain(
        `https://github.com/${project.repoOwner}/${project.repoName}`
      );
    }
  });

  it("keeps public entries and their public metadata", async () => {
    vi.stubEnv("ACTIVITY_USE_FIXTURES", "1");

    const response = await GET();
    const body = (await response.json()) as ReposResponse;
    const kurultai = body.projects.find((project) => project.slug === "kurultai");

    expect(kurultai).toBeDefined();
    expect(kurultai).toHaveProperty("stars");
    expect(kurultai).toHaveProperty("forks");
    expect(kurultai).toHaveProperty("openIssues");
    expect(kurultai).toHaveProperty("lastUpdated");
    expect(kurultai).toHaveProperty("liveUrl");
  });
});