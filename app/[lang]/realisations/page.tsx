import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import ProjectReel from "@/components/ProjectReel";
import { buildProjects } from "@/lib/realisations";
import {
  getDictionary,
  isLocale,
  defaultLocale,
  locales,
  localePath,
  type Locale,
} from "@/lib/i18n";

type Props = { params: Promise<{ lang: string }> };

export const generateStaticParams = () => locales.map((lang) => ({ lang }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang: langParam } = await params;
  const lang = isLocale(langParam) ? langParam : defaultLocale;
  const dict = getDictionary(lang);
  return {
    title: `${dict.realisationsPage.heading} — ${dict.company}`,
    description: dict.realisationsPage.intro,
  };
}

export default async function RealisationsPage({ params }: Props) {
  const { lang: langParam } = await params;
  const lang = isLocale(langParam) ? langParam : defaultLocale;
  const dict = getDictionary(lang);
  const r = dict.realisationsPage;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <main className="max-w-6xl mx-auto px-6 pt-12 pb-16 md:pt-16">

        {/* ── Intro ── */}
        <section className="grid md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-6 md:gap-16 items-end">
          <h1 className="text-4xl md:text-6xl font-black text-slate-900 text-balance leading-[1.02] tracking-[-0.03em]">
            {r.heading}
          </h1>
          <div>
            <p className="text-base md:text-lg text-slate-600 leading-relaxed text-pretty">{r.intro}</p>
            <p className="mt-3 text-sm font-medium text-slate-500">{r.trustStat}</p>
          </div>
        </section>

        {/* ── Projects ── */}
        <div className="mt-12 md:mt-16">
          <ProjectReel
            projects={buildProjects(lang, dict)}
            labels={{
              label: r.reel.label,
              previous: r.reel.previous,
              next: r.reel.next,
              position: r.reel.position,
              screen: r.reel.screen,
              downloadOn: r.reel.downloadOn,
              comingSoon: r.reel.comingSoon,
            }}
          />
        </div>

        {/* ── What UPLAB Afrique says ── */}
        <figure className="mt-24 md:mt-32 grid md:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)] gap-6 md:gap-16">
          <figcaption className="flex md:flex-col gap-3 md:gap-2 items-center md:items-start">
            <span className="w-11 h-11 rounded-full bg-slate-900 text-yellow-400 flex items-center justify-center font-bold text-sm shrink-0" aria-hidden="true">
              DC
            </span>
            <span>
              <span className="block font-bold text-slate-900">Diansonguila Christ</span>
              <span className="block text-sm text-slate-500">{r.testimonial.role}, UPLAB Afrique</span>
            </span>
          </figcaption>
          <blockquote className="text-lg md:text-2xl font-medium text-slate-800 leading-relaxed text-pretty max-w-[62ch] border-l-0">
            <span className="text-yellow-500 font-black" aria-hidden="true">“</span>
            {r.testimonial.quote}
            <span className="text-yellow-500 font-black" aria-hidden="true">”</span>
          </blockquote>
        </figure>

        {/* ── CTA ── */}
        <section className="mt-24 md:mt-32 rounded-2xl bg-yellow-400 px-8 md:px-12 py-10 md:py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-slate-900 leading-snug text-balance max-w-[28ch]">
              {r.cta.heading}
            </h2>
            <p className="mt-2 text-slate-800 text-sm md:text-base">{r.cta.description}</p>
          </div>
          <Link
            href={localePath(lang as Locale, "/contact")}
            className="inline-flex items-center gap-2 bg-slate-900 text-white hover:bg-slate-700 font-bold px-7 py-3 rounded-xl shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-900"
          >
            {r.cta.button}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </section>
      </main>
    </div>
  );
}
