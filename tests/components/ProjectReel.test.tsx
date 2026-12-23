import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import { existsSync } from "fs";
import { join } from "path";
import ProjectReel, { type ReelLabels, type ReelProject } from "@/components/ProjectReel";
import { buildProjects, reelImages } from "@/lib/realisations";
import { getDictionary } from "@/lib/i18n";

const labels: ReelLabels = {
  label: "Projects",
  previous: "Previous project",
  next: "Next project",
  position: "{current} of {total}",
  screen: "Show screen {n} of {total}",
  downloadOn: "Download on",
  comingSoon: "Coming soon on",
};

const theme = { surface: "#000", ink: "#fff", muted: "#ccc", accent: "#f00", dark: true };

function phoneProject(id: string, screens = 3): ReelProject {
  return {
    id,
    name: id.toUpperCase(),
    category: "Mobile app",
    attribution: "Built by us",
    tagline: `${id} tagline`,
    description: `${id} description`,
    links: [{ kind: "site", href: `https://${id}.example`, label: `Visit ${id}` }],
    media: { type: "phone", screens: Array.from({ length: screens }, (_, i) => ({ src: `/${id}/${i}.png`, alt: `${id} screen ${i + 1}` })) },
    theme,
  };
}

const projects = [phoneProject("alpha"), phoneProject("beta"), phoneProject("gamma", 1)];

// ── Browser API doubles ────────────────────────────────────────────────────

let intersect: (visible: boolean) => void = () => {};
let reducedMotion = false;
let resizeCallbacks: (() => void)[] = [];

beforeEach(() => {
  reducedMotion = false;
  resizeCallbacks = [];
  globalThis.IntersectionObserver = class {
    constructor(cb: IntersectionObserverCallback) {
      intersect = (visible) => act(() => cb([{ isIntersecting: visible } as IntersectionObserverEntry], this as unknown as IntersectionObserver));
    }
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() { return []; }
  } as unknown as typeof IntersectionObserver;
  globalThis.ResizeObserver = class {
    constructor(cb: () => void) { resizeCallbacks.push(cb); }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia = ((query: string) => ({
    matches: query.includes("reduce") ? reducedMotion : false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  vi.useRealTimers();
});

const tabs = () => screen.getAllByRole("tab");
const selected = () => tabs().findIndex((t) => t.getAttribute("aria-selected") === "true");
const activeScreenLabel = () =>
  screen.queryAllByRole("button", { name: /Show screen/ }).find((b) => b.getAttribute("aria-current") === "true")?.getAttribute("aria-label");

describe("ProjectReel navigation", () => {
  it("starts on the first project and only exposes its copy", () => {
    render(<ProjectReel projects={projects} labels={labels} />);
    expect(selected()).toBe(0);
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", "reel-tab-alpha");
    expect(screen.getByRole("heading", { name: "ALPHA" })).toBeInTheDocument();
    // Other projects' copy is hidden from assistive tech and the tab order.
    expect(screen.queryByRole("heading", { name: "BETA" })).toBeNull();
    expect(screen.getByRole("link", { name: "Visit beta", hidden: true })).toHaveAttribute("tabindex", "-1");
  });

  it("activates a project on tab click and wipes from the previous one", () => {
    render(<ProjectReel projects={projects} labels={labels} />);
    fireEvent.click(tabs()[2]);
    expect(selected()).toBe(2);
    const layers = screen.getByTestId("reel-stage").querySelectorAll("[data-state]");
    expect([...layers].map((l) => l.getAttribute("data-state"))).toEqual(["previous", "before", "active"]);
    expect(screen.getByRole("heading", { name: "GAMMA" })).toBeInTheDocument();
  });

  it("previous / next buttons wrap around and update the counter", () => {
    render(<ProjectReel projects={projects} labels={labels} />);
    const [prev] = screen.getAllByRole("button", { name: "Previous project" });
    const [next] = screen.getAllByRole("button", { name: "Next project" });
    fireEvent.click(prev);
    expect(selected()).toBe(2);
    expect(screen.getAllByText("3 of 3").length).toBeGreaterThan(0);
    fireEvent.click(next);
    expect(selected()).toBe(0);
  });

  it("supports arrow, Home and End keys on the tabs and moves focus", () => {
    render(<ProjectReel projects={projects} labels={labels} />);
    fireEvent.keyDown(tabs()[0], { key: "ArrowRight" });
    expect(selected()).toBe(1);
    expect(document.activeElement).toBe(tabs()[1]);
    fireEvent.keyDown(tabs()[1], { key: "End" });
    expect(selected()).toBe(2);
    fireEvent.keyDown(tabs()[2], { key: "ArrowRight" });
    expect(selected()).toBe(0);
    fireEvent.keyDown(tabs()[0], { key: "ArrowLeft" });
    expect(selected()).toBe(2);
    fireEvent.keyDown(tabs()[2], { key: "Home" });
    expect(selected()).toBe(0);
    expect(tabs().map((t) => t.tabIndex)).toEqual([0, -1, -1]);
  });

  it("switches project on a horizontal swipe but not on a vertical scroll", () => {
    render(<ProjectReel projects={projects} labels={labels} />);
    const stage = screen.getByTestId("reel-stage");
    fireEvent.pointerDown(stage, { clientX: 300, clientY: 100 });
    fireEvent.pointerUp(stage, { clientX: 200, clientY: 110 });
    expect(selected()).toBe(1);
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 100 });
    fireEvent.pointerUp(stage, { clientX: 300, clientY: 100 });
    expect(selected()).toBe(0);
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 100 });
    fireEvent.pointerUp(stage, { clientX: 140, clientY: 400 });
    expect(selected()).toBe(0);
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 100 });
    fireEvent.pointerUp(stage, { clientX: 170, clientY: 100 }); // under the threshold
    expect(selected()).toBe(0);
  });

  it("sizes the copy area to the active project, not the longest one", () => {
    const heights: Record<string, number> = { alpha: 300, beta: 900, gamma: 420 };
    const spy = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      const heading = this.querySelector?.("h3")?.textContent?.toLowerCase();
      return heading && this.dataset.active ? heights[heading] : 0;
    });
    render(<ProjectReel projects={projects} labels={labels} />);
    const area = screen.getByTestId("reel-copy-area");
    expect(area.style.getPropertyValue("--copy-h")).toBe("300px");
    fireEvent.click(tabs()[1]);
    expect(area.style.getPropertyValue("--copy-h")).toBe("900px");
    fireEvent.click(tabs()[2]);
    expect(area.style.getPropertyValue("--copy-h")).toBe("420px");
    // Re-measures when the text reflows (e.g. viewport resize).
    heights.gamma = 500;
    act(() => resizeCallbacks.at(-1)?.());
    expect(area.style.getPropertyValue("--copy-h")).toBe("500px");
    spy.mockRestore();
  });
});

describe("ProjectReel app screens", () => {
  it("lets the visitor pick a screen with the dots", () => {
    render(<ProjectReel projects={projects} labels={labels} />);
    expect(activeScreenLabel()).toBe("Show screen 1 of 3");
    fireEvent.click(screen.getByRole("button", { name: "Show screen 3 of 3" }));
    expect(activeScreenLabel()).toBe("Show screen 3 of 3");
    // A single-screen project has no dots.
    fireEvent.click(tabs()[2]);
    expect(screen.queryAllByRole("button", { name: /Show screen/ })).toHaveLength(0);
  });

  it("cycles screens only while the stage is in view", () => {
    vi.useFakeTimers();
    render(<ProjectReel projects={projects} labels={labels} />);
    act(() => { vi.advanceTimersByTime(4000); });
    expect(activeScreenLabel()).toBe("Show screen 1 of 3");
    intersect(true);
    act(() => { vi.advanceTimersByTime(3300); });
    expect(activeScreenLabel()).toBe("Show screen 2 of 3");
    intersect(false);
    act(() => { vi.advanceTimersByTime(10000); });
    expect(activeScreenLabel()).toBe("Show screen 2 of 3");
  });

  it("pauses while hovered", () => {
    vi.useFakeTimers();
    render(<ProjectReel projects={projects} labels={labels} />);
    intersect(true);
    fireEvent.mouseEnter(screen.getByTestId("reel-stage"));
    act(() => { vi.advanceTimersByTime(10000); });
    expect(activeScreenLabel()).toBe("Show screen 1 of 3");
    fireEvent.mouseLeave(screen.getByTestId("reel-stage"));
    act(() => { vi.advanceTimersByTime(3300); });
    expect(activeScreenLabel()).toBe("Show screen 2 of 3");
  });

  it("does not auto-cycle when the visitor prefers reduced motion", () => {
    reducedMotion = true;
    vi.useFakeTimers();
    render(<ProjectReel projects={projects} labels={labels} />);
    intersect(true);
    act(() => { vi.advanceTimersByTime(10000); });
    expect(activeScreenLabel()).toBe("Show screen 1 of 3");
  });
});

describe("realisations data", () => {
  it.each(["en", "fr"] as const)("links Nysymb to its %s site first", (lang) => {
    const built = buildProjects(lang, getDictionary(lang));
    expect(built.map((p) => p.id)).toEqual(["nysymb", "nysymb-app", "kimuntu", "kota-pona", "uplab-afrique"]);
    const nysymb = built[0];
    expect(nysymb.links[0]).toMatchObject({ kind: "site", href: `https://nysymb.com/${lang}` });
    expect(nysymb.media.type).toBe("web");
  });

  it.each(["en", "fr"] as const)("lists the Nysymb app on the App Store (%s) and Google Play", (lang) => {
    const app = buildProjects(lang, getDictionary(lang)).find((p) => p.id === "nysymb-app")!;
    expect(app.links).toEqual([
      { kind: "appStore", href: `https://apps.apple.com/ca/app/nysymb/id6805629598?l=${lang === "fr" ? "fr-CA" : "en"}` },
      { kind: "googlePlay", href: "https://play.google.com/store/apps/details?id=com.soizenfier.nysymb" },
    ]);
    expect(app.media).toMatchObject({ type: "phone", framed: false, backdrop: { src: reelImages.nysymbAppBanner } });
    if (app.media.type === "phone") expect(app.media.screens).toHaveLength(5);
  });

  it("links the Nysymb app to both stores on the page", () => {
    render(<ProjectReel projects={buildProjects("fr", getDictionary("fr"))} labels={labels} />);
    fireEvent.click(screen.getByRole("tab", { name: /Nysymb App/ }));
    const panel = screen.getByRole("tabpanel");
    const visible = (name: RegExp) => within(panel).getAllByRole("link", { name }).filter((a) => !a.closest("[inert]"));
    expect(visible(/App Store/).map((a) => a.getAttribute("href"))).toEqual([expect.stringContaining("id6805629598")]);
    expect(visible(/Google Play/).map((a) => a.getAttribute("href"))).toEqual(["https://play.google.com/store/apps/details?id=com.soizenfier.nysymb"]);
  });

  it("shows a store that is not live yet as a 'coming soon' badge, not a link", () => {
    const soonProject = { ...projects[0], links: [{ kind: "googlePlaySoon" as const }] };
    render(<ProjectReel projects={[soonProject]} labels={labels} />);
    const soon = screen.getByTestId("store-soon");
    expect(soon).toHaveTextContent("Coming soon onGoogle Play");
    expect(soon.closest("a")).toBeNull();
    expect(screen.queryByRole("link", { name: /Google Play/ })).toBeNull();
  });

  it("every reel image exists in /public", () => {
    const paths = Object.values(reelImages).flatMap((v) => (typeof v === "string" ? [v] : Array.isArray(v) ? v : Object.values(v)));
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) expect(existsSync(join(process.cwd(), "public", p)), p).toBe(true);
  });

  it("renders the real projects with their store links", () => {
    render(<ProjectReel projects={buildProjects("fr", getDictionary("fr"))} labels={labels} />);
    fireEvent.click(screen.getByRole("tab", { name: /KimuNtu/ }));
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByRole("link", { name: /Google Play/ })).toHaveAttribute("href", expect.stringContaining("play.google.com"));
  });
});
