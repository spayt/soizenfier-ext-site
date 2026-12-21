"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import styles from "./ProjectReel.module.css";

// ── Data shape (built on the server by the realisations page) ──────────────

export type ReelTheme = {
  /** Stage background: the client's own world. */
  surface: string;
  /** Main text on the surface. */
  ink: string;
  /** Secondary text on the surface (≥ 4.5:1). */
  muted: string;
  /** Client accent: markers, focus ring. */
  accent: string;
  /** True for dark surfaces (picks the button style). */
  dark: boolean;
};

export type ReelLink =
  | { kind: "appStore"; href: string }
  | { kind: "googlePlay"; href: string }
  /** Store listing not live yet: a non-clickable "coming soon" badge. */
  | { kind: "googlePlaySoon" }
  | { kind: "site"; href: string; label: string }
  | { kind: "gallery"; href: string; label: string };

export type ReelMedia =
  | {
      type: "phone";
      screens: { src: string; alt: string }[];
      /** false for store visuals that already include a device frame. */
      framed?: boolean;
      /** Wide image shown behind the screens (e.g. the store banner). */
      backdrop?: { src: string; alt: string };
    }
  | {
      type: "web";
      host: string;
      desktop: { src: string; alt: string };
      mobile: { src: string; alt: string };
    };

export type ReelProject = {
  id: string;
  name: string;
  category: string;
  attribution: string;
  tagline: string;
  description: string;
  features?: string[];
  links: ReelLink[];
  media: ReelMedia;
  theme: ReelTheme;
};

export type ReelLabels = {
  label: string;
  previous: string;
  next: string;
  position: string;
  screen: string;
  downloadOn: string;
  comingSoon: string;
};

const SCREEN_INTERVAL_MS = 3200;
const SWIPE_THRESHOLD_PX = 50;

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion() {
  return typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// ── Store badges ────────────────────────────────────────────────────────────

const APPLE_PATH = "M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.79 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z";
const PLAY_PATH = "M3.18 23.76c.35.2.74.24 1.12.14l12.73-7.36-2.79-2.79-11.06 10.01zM20.06 9.37l-2.93-1.69-3.14 3.14 3.14 3.14 2.95-1.71a2 2 0 0 0 0-2.88zM1 1.23v21.54l11.29-10.77L1 1.23zm15.03 6.82L4.3.37 15.07 11.3l.96-3.25z";

function ProjectLink({
  link,
  theme,
  downloadOn,
  comingSoon,
  primary,
  tabIndex,
}: {
  link: ReelLink;
  theme: ReelTheme;
  downloadOn: string;
  comingSoon: string;
  primary: boolean;
  tabIndex: number;
}) {
  // Primary: solid in the surface's ink colour. Secondary: outlined.
  const solid: CSSProperties = { background: theme.ink, color: theme.surface, borderColor: theme.ink };
  const outline: CSSProperties = { color: theme.ink, borderColor: `color-mix(in srgb, ${theme.ink} 35%, transparent)` };
  const style = primary ? solid : outline;
  const base = `${styles.action} inline-flex items-center gap-3 rounded-lg border px-4 py-2.5 text-sm font-semibold`;

  if (link.kind === "googlePlaySoon") {
    return (
      <span className={`${base} ${styles.soon}`} style={outline} data-testid="store-soon">
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d={PLAY_PATH} />
        </svg>
        <span className="text-left leading-tight">
          <span className="block text-[10px] font-medium opacity-75">{comingSoon}</span>
          <span className="font-bold">Google Play</span>
        </span>
      </span>
    );
  }

  if (link.kind === "appStore" || link.kind === "googlePlay") {
    const store = link.kind === "appStore" ? "App Store" : "Google Play";
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={base} style={style} tabIndex={tabIndex}>
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d={link.kind === "appStore" ? APPLE_PATH : PLAY_PATH} />
        </svg>
        <span className="text-left leading-tight">
          <span className="block text-[10px] font-medium opacity-75">{downloadOn}</span>
          <span className="font-bold">{store}</span>
        </span>
      </a>
    );
  }

  if (link.kind === "gallery") {
    return (
      <Link href={link.href} className={`${styles.textLink} inline-flex items-center gap-1.5 text-sm font-semibold`} style={{ color: theme.ink }} tabIndex={tabIndex}>
        {link.label}
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </Link>
    );
  }

  return (
    <a href={link.href} target="_blank" rel="noopener noreferrer" className={base} style={style} tabIndex={tabIndex}>
      {link.label}
      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
    </a>
  );
}

// ── Device mockups ──────────────────────────────────────────────────────────

function Phone({
  project,
  activeScreen,
  className = "",
}: {
  project: ReelProject;
  activeScreen: number;
  className?: string;
}) {
  if (project.media.type !== "phone") return null;
  const { screens, framed = true } = project.media;
  return (
    <div className={`${framed ? styles.phone : styles.shot} ${className}`}>
      <div className={styles.phoneScreen}>
        {screens.map((screen, i) => (
          <Image
            key={screen.src}
            src={screen.src}
            alt={screen.alt}
            fill
            sizes="240px"
            className={styles.phoneImage}
            data-active={i === activeScreen ? "true" : "false"}
            aria-hidden={i === activeScreen ? undefined : true}
          />
        ))}
      </div>
    </div>
  );
}

function Browser({ project }: { project: ReelProject }) {
  if (project.media.type !== "web") return null;
  const { host, desktop, mobile } = project.media;
  return (
    <div className={styles.webMock}>
      <div className={styles.browser}>
        <div className={styles.browserBar} aria-hidden="true">
          <span /><span /><span />
          <em>{host}</em>
        </div>
        <Image src={desktop.src} alt={desktop.alt} width={1440} height={810} sizes="(min-width: 1024px) 560px, 90vw" className="block w-full h-auto" />
      </div>
      <div className={`${styles.phone} ${styles.phoneSmall}`}>
        <div className={styles.phoneScreen}>
          <Image src={mobile.src} alt={mobile.alt} fill sizes="130px" className={styles.phoneImage} data-active="true" />
        </div>
      </div>
    </div>
  );
}

// ── The reel ────────────────────────────────────────────────────────────────

export default function ProjectReel({ projects, labels }: { projects: ReelProject[]; labels: ReelLabels }) {
  const [active, setActive] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const [screen, setScreen] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const copyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [copyHeight, setCopyHeight] = useState<number | null>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const total = projects.length;
  const project = projects[active];
  const screens = project.media.type === "phone" ? project.media.screens.length : 0;

  const goTo = useCallback(
    (index: number, focusTab = false) => {
      const next = ((index % total) + total) % total;
      if (next === active) return;
      setPrevious(active);
      setActive(next);
      setScreen(0);
      if (focusTab) tabRefs.current[next]?.focus();
    },
    [active, total],
  );

  // Sliding underline under the active project name.
  useIsomorphicLayoutEffect(() => {
    const tab = tabRefs.current[active];
    const bar = indicatorRef.current;
    if (!tab || !bar) return;
    bar.style.transform = `translateX(${tab.offsetLeft}px) scaleX(${tab.offsetWidth})`;
    tab.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [active]);

  // The copy area follows the active project's text height (all copies stay
  // stacked in the DOM, so without this it would keep the longest one's height).
  useIsomorphicLayoutEffect(() => {
    const el = copyRefs.current[active];
    if (!el) return;
    const measure = () => setCopyHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [active]);

  // Only cycle the app screens while the stage is on screen.
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (screens < 2 || paused || !inView || prefersReducedMotion()) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setScreen((s) => (s + 1) % screens);
    }, SCREEN_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [screens, paused, inView, active]);

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const moves: Record<string, number> = {
      ArrowRight: active + 1,
      ArrowLeft: active - 1,
      Home: 0,
      End: total - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      goTo(moves[event.key], true);
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    swipeStart.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      goTo(dx < 0 ? active + 1 : active - 1);
    }
  };

  const theme = project.theme;

  return (
    <section aria-label={labels.label} className={styles.reel}>
      {/* Project names: tabs with a sliding underline */}
      <div className="flex items-end justify-between gap-6 border-b border-slate-200">
        <div role="tablist" aria-label={labels.label} className={`${styles.tabs} relative flex gap-6 md:gap-10 overflow-x-auto`}>
          {projects.map((p, i) => (
            <button
              key={p.id}
              ref={(el) => { tabRefs.current[i] = el; }}
              id={`reel-tab-${p.id}`}
              role="tab"
              type="button"
              aria-selected={i === active}
              aria-controls="reel-panel"
              tabIndex={i === active ? 0 : -1}
              onClick={() => goTo(i)}
              onKeyDown={onTabKeyDown}
              className={`${styles.tab} shrink-0 pb-4 pt-1 text-left`}
            >
              <span className="block text-xl md:text-3xl font-black tracking-[-0.02em]">{p.name}</span>
              <span className="block mt-1 text-xs font-medium">{p.category}</span>
            </button>
          ))}
          <span ref={indicatorRef} className={styles.indicator} aria-hidden="true" />
        </div>

        <div className="hidden sm:flex items-center gap-3 pb-4 shrink-0">
          <span className="text-sm text-slate-500 tabular-nums" aria-live="polite">
            {fill(labels.position, { current: active + 1, total })}
          </span>
          <button type="button" onClick={() => goTo(active - 1)} aria-label={labels.previous} className={styles.navButton}>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => goTo(active + 1)} aria-label={labels.next} className={styles.navButton}>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Stage: each project is a full-size layer (its colour + its device);
          switching wipes the new layer in from the side you navigate to. */}
      <div
        ref={stageRef}
        id="reel-panel"
        role="tabpanel"
        aria-labelledby={`reel-tab-${project.id}`}
        data-testid="reel-stage"
        className={styles.stage}
        style={{ "--ink": theme.ink, "--accent": theme.accent } as CSSProperties}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { swipeStart.current = null; }}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {projects.map((p, i) => {
          const state = i === active ? "active" : i === previous ? "previous" : i < active ? "before" : "after";
          return (
            <div
              key={p.id}
              className={styles.layer}
              data-state={state}
              style={{ background: p.theme.surface }}
              aria-hidden={i === active ? undefined : true}
            >
              <div className={styles.device} data-kind={p.media.type}>
                {p.media.type === "phone" && p.media.backdrop && (
                  <Image
                    src={p.media.backdrop.src}
                    alt=""
                    fill
                    sizes="(min-width: 900px) 560px, 100vw"
                    className={styles.backdrop}
                    aria-hidden="true"
                  />
                )}
                {p.media.type === "phone" ? (
                  <Phone project={p} activeScreen={i === active ? screen : 0} />
                ) : (
                  <Browser project={p} />
                )}
              </div>
            </div>
          );
        })}

        {/* Copy: every project's text stays in the DOM; only the active one shows and sets the height */}
        <div
          className={styles.copyArea}
          data-testid="reel-copy-area"
          style={copyHeight === null ? undefined : ({ "--copy-h": `${copyHeight}px` } as CSSProperties)}
        >
          {projects.map((p, i) => {
            const isActive = i === active;
            return (
              <div
                key={p.id}
                ref={(el) => { copyRefs.current[i] = el; }}
                className={styles.copy}
                data-kind={p.media.type}
                data-active={isActive ? "true" : "false"}
                aria-hidden={isActive ? undefined : true}
                inert={isActive ? undefined : true}
                style={{ "--ink": p.theme.ink, "--muted": p.theme.muted, "--accent": p.theme.accent } as CSSProperties}
              >
                <h3 className="text-3xl md:text-5xl font-black tracking-[-0.03em] leading-[1.02]">{p.name}</h3>
                <p className={`${styles.muted} mt-2 text-xs md:text-sm font-medium`}>{p.attribution}</p>
                <p className="mt-5 text-lg md:text-xl font-semibold leading-snug text-balance max-w-[36ch]">{p.tagline}</p>
                <p className={`${styles.muted} mt-4 text-sm md:text-[15px] leading-relaxed max-w-[60ch] text-pretty`}>{p.description}</p>
                {p.features && (
                  <ul className="mt-5 grid gap-2 text-sm max-w-[60ch]">
                    {p.features.map((feature) => (
                      <li key={feature} className="flex gap-3">
                        <span className={styles.bullet} aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  {p.links.map((link, li) => (
                    <ProjectLink
                      key={"href" in link ? link.href : link.kind}
                      link={link}
                      theme={p.theme}
                      downloadOn={labels.downloadOn}
                      comingSoon={labels.comingSoon}
                      primary={li === 0}
                      tabIndex={isActive ? 0 : -1}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {screens > 1 && (
          <div className={styles.dots}>
            {Array.from({ length: screens }, (_, i) => (
              <button
                key={i}
                type="button"
                className={styles.dot}
                aria-label={fill(labels.screen, { n: i + 1, total: screens })}
                aria-current={i === screen ? "true" : undefined}
                onClick={() => setScreen(i)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Small screens: previous / next under the stage */}
      <div className="mt-4 flex sm:hidden items-center justify-between">
        <button type="button" onClick={() => goTo(active - 1)} aria-label={labels.previous} className={styles.navButton}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        </button>
        <span className="text-sm text-slate-500 tabular-nums">{fill(labels.position, { current: active + 1, total })}</span>
        <button type="button" onClick={() => goTo(active + 1)} aria-label={labels.next} className={styles.navButton}>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
