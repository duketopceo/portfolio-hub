import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TYPE_SCALE_PX } from "@/lib/type-scale";

const mocks = vi.hoisted(() => ({
  getProjectBySlug: vi.fn(),
}));

vi.mock("@/lib/github", () => ({
  getProjectBySlug: mocks.getProjectBySlug,
  getAllSlugs: () => [],
}));

vi.mock("next/og", () => ({
  ImageResponse: class {
    element: ReactNode;
    options: unknown;

    constructor(element: ReactNode, options: unknown) {
      this.element = element;
      this.options = options;
    }
  },
}));

import Image from "./opengraph-image";

const baseProject = {
  slug: "orchestral",
  displayName: "Orchestral",
  tagline: "An orchestration harness with recorded measurements.",
  category: "ai",
  repoName: "orchestral",
  repoOwner: "duketopceo",
  private: false,
  measured: [
    {
      label: "Pass rate",
      value: "14 of 16 runs (88%)",
      method: "Recorded method",
      source: "Recorded source",
      measuredOn: "2026-11-10",
    },
  ],
};

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) {
    return textOf((node.props as { children?: ReactNode }).children);
  }
  return "";
}

function fontSizes(node: ReactNode): number[] {
  if (Array.isArray(node)) return node.flatMap(fontSizes);
  if (!isValidElement(node)) return [];
  const props = node.props as { children?: ReactNode; style?: { fontSize?: number } };
  return [
    ...(typeof props.style?.fontSize === "number" ? [props.style.fontSize] : []),
    ...fontSizes(props.children),
  ];
}

async function renderTree(project: typeof baseProject) {
  mocks.getProjectBySlug.mockResolvedValue(project);
  const response = (await Image({
    params: Promise.resolve({ slug: project.slug }),
  })) as unknown as { element: ReactElement };
  return response.element;
}

describe("project opengraph image", () => {
  beforeEach(() => {
    mocks.getProjectBySlug.mockReset();
  });

  it("uses only approved type roles and the catalog hierarchy", async () => {
    const tree = await renderTree(baseProject);
    const sizes = fontSizes(tree);
    const approved = new Set<number>(Object.values(TYPE_SCALE_PX));

    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.every((size) => approved.has(size))).toBe(true);
    expect(textOf(tree)).toContain("Orchestral");
    expect(textOf(tree)).toContain(baseProject.tagline);
    expect(textOf(tree)).toContain("Applied AI");
  });

  it("does not render measured values that are not part of the share card", async () => {
    const tree = await renderTree(baseProject);

    expect(textOf(tree)).not.toContain("14 of 16 runs (88%)");
  });

  it("does not expose private repository identifiers", async () => {
    const tree = await renderTree({
      ...baseProject,
      slug: "kate",
      displayName: "Kate",
      private: true,
      repoName: "PRIVATE-REPO-SENTINEL",
      repoOwner: "PRIVATE-OWNER-SENTINEL",
    });

    expect(textOf(tree)).not.toContain("PRIVATE-REPO-SENTINEL");
    expect(textOf(tree)).not.toContain("PRIVATE-OWNER-SENTINEL");
    expect(textOf(tree)).not.toContain("github.com");
  });
});