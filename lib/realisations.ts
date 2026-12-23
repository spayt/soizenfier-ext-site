import type { ReelProject, ReelTheme } from "@/components/ProjectReel";
import type { Locale, TranslationDictionary } from "@/lib/i18n";

// Each stage takes on the client's own colours, taken from their product.
// Muted text is ≥ 4.5:1 on its surface.
const themes = {
  nysymb: { surface: "#15110E", ink: "#F3EBDD", muted: "#B9AC98", accent: "#D4743A", dark: true },
  kimuntu: { surface: "#FCE9E6", ink: "#3B0D0A", muted: "#7E2E27", accent: "#D93A30", dark: false },
  kotaPona: { surface: "#FFF3D1", ink: "#2B2100", muted: "#6A5310", accent: "#A87600", dark: false },
  uplabAfrique: { surface: "#0F141B", ink: "#F2EDE4", muted: "#A9B1BC", accent: "#E07B39", dark: true },
} satisfies Record<string, ReelTheme>;

// Real screenshots, in the order they best tell each app's story.
export const reelImages = {
  kimuntu: ["01.png", "02.png", "03.png", "04.png", "05.png"].map((f) => `/NtuAppImages/${f}`),
  kotaPona: [
    "00-One-App-Every-Local-Business.png",
    "02-Shop-Every-Aisle.png",
    "03-Fresh-Groceries-Delivered.png",
    "05-Checkout-In-Seconds.png",
    "06-Book-Local-Services.png",
  ].map((f) => `/Kota-PonaAppImages/${f}`),
  nysymb: { desktop: "/NysymbImages/desktop.jpg", mobile: "/NysymbImages/mobile.jpg" },
  // App Store visuals (they include their own device frame).
  nysymbApp: ["01.jpg", "02.jpg", "03.jpg", "04.jpg", "05.jpg"].map((f) => `/NysymbAppImages/${f}`),
  nysymbAppBanner: "/NysymbAppImages/banner.jpg",
  uplabAfrique: { desktop: "/UplabAfriqueImages/desktop.png", mobile: "/UplabAfriqueImages/mobile.png" },
};

export function buildProjects(lang: Locale, dict: TranslationDictionary): ReelProject[] {
  const r = dict.realisationsPage;
  const screenAlt = (name: string, n: number) =>
    r.reel.screenAlt.replace("{name}", name).replace("{n}", String(n));
  const phone = (name: string, srcs: string[]) => ({
    type: "phone" as const,
    screens: srcs.map((src, i) => ({ src, alt: screenAlt(name, i + 1) })),
  });

  return [
    {
      id: "nysymb",
      name: "Nysymb",
      category: r.categories.platform,
      attribution: r.nysymb.attribution,
      tagline: r.nysymb.tagline,
      description: r.nysymb.description,
      features: r.nysymb.features,
      links: [{ kind: "site", href: `https://nysymb.com/${lang}`, label: r.nysymb.viewSite }],
      media: {
        type: "web",
        host: "nysymb.com",
        desktop: { src: reelImages.nysymb.desktop, alt: `Nysymb — ${lang === "fr" ? "accueil sur ordinateur" : "home page on desktop"}` },
        mobile: { src: reelImages.nysymb.mobile, alt: `Nysymb — ${lang === "fr" ? "accueil sur mobile" : "home page on mobile"}` },
      },
      theme: themes.nysymb,
    },
    {
      id: "nysymb-app",
      name: "Nysymb App",
      category: r.categories.mobile,
      attribution: r.nysymbApp.attribution,
      tagline: r.nysymbApp.tagline,
      description: r.nysymbApp.description,
      features: r.nysymbApp.features,
      links: [
        { kind: "appStore", href: `https://apps.apple.com/ca/app/nysymb/id6805629598?l=${lang === "fr" ? "fr-CA" : "en"}` },
        { kind: "googlePlay", href: "https://play.google.com/store/apps/details?id=com.soizenfier.nysymb" },
      ],
      media: {
        ...phone("Nysymb", reelImages.nysymbApp),
        framed: false,
        backdrop: { src: reelImages.nysymbAppBanner, alt: "" },
      },
      theme: themes.nysymb,
    },
    {
      id: "kimuntu",
      name: "KimuNtu",
      category: r.categories.mobile,
      attribution: r.kimuntu.attribution,
      tagline: r.kimuntu.tagline,
      description: r.kimuntu.description,
      features: r.kimuntu.features,
      links: [
        { kind: "googlePlay", href: "https://play.google.com/store/apps/details?id=com.soizenfier.ntu" },
        { kind: "appStore", href: "https://apps.apple.com/us/app/kimuntu/id6762160291" },
        { kind: "gallery", href: "/kimuntu", label: r.kimuntu.viewGallery },
      ],
      media: phone("KimuNtu", reelImages.kimuntu),
      theme: themes.kimuntu,
    },
    {
      id: "kota-pona",
      name: "Kota-Pona",
      category: r.categories.mobile,
      attribution: r.kotaPona.attribution,
      tagline: r.kotaPona.tagline,
      description: r.kotaPona.description,
      links: [
        { kind: "appStore", href: "https://apps.apple.com/ca/app/kota-pona/id6792008821?l=fr-CA" },
        { kind: "googlePlay", href: "https://play.google.com/store/apps/details?id=com.soizenfier.zandu" },
        { kind: "gallery", href: "/kota-pona", label: r.kotaPona.viewGallery },
      ],
      media: phone("Kota-Pona", reelImages.kotaPona),
      theme: themes.kotaPona,
    },
    {
      id: "uplab-afrique",
      name: "UPLAB Afrique",
      category: r.categories.website,
      attribution: r.uplabAfrique.attribution,
      tagline: r.uplabAfrique.tagline,
      description: r.uplabAfrique.description,
      links: [{ kind: "site", href: `https://www.uplabafrique.org/${lang}`, label: r.uplabAfrique.viewSite }],
      media: {
        type: "web",
        host: "uplabafrique.org",
        desktop: { src: reelImages.uplabAfrique.desktop, alt: `UPLAB Afrique — ${lang === "fr" ? "accueil sur ordinateur" : "home page on desktop"}` },
        mobile: { src: reelImages.uplabAfrique.mobile, alt: `UPLAB Afrique — ${lang === "fr" ? "accueil sur mobile" : "home page on mobile"}` },
      },
      theme: themes.uplabAfrique,
    },
  ];
}
