import Link from "next/link";
import PageSeo from "@/components/common/PageSeo";
import LeadGenerationButton from "@/components/common/LeadGenerationButton";
import { destinations } from "@/components/sections/mbbs/mbbsData";

const slugFor = (name) => name.toLowerCase().replace(/\s+/g, "-");

export function getStaticPaths() {
  return { paths: destinations.map((country) => ({ params: { slug: slugFor(country.name) } })), fallback: false };
}

export function getStaticProps({ params }) {
  const country = destinations.find((item) => slugFor(item.name) === params.slug);
  return country ? { props: { country } } : { notFound: true };
}

const planningSteps = [
  { number: "01", title: "Explore your options", text: "Compare universities, course structure and the total cost of study." },
  { number: "02", title: "Prepare your application", text: "Review eligibility and gather the documents each institution requests." },
  { number: "03", title: "Plan your next steps", text: "Prepare for admission, visa requirements and your journey abroad." },
];

export default function MbbsCountryPage({ country }) {
  return <main className="min-h-screen bg-[#f5f8fc] pb-20 pt-[109px]">
    <PageSeo title={`MBBS in ${country.name} | Immify`} description={`Explore MBBS study options in ${country.name}.`} />
    <section className="relative isolate overflow-hidden bg-[#0b2346] px-4 pb-8 pt-6 text-white sm:px-6 sm:pb-10 lg:px-8">
      <div className="absolute inset-0 -z-20 bg-cover bg-top" style={{ backgroundImage: `url("${country.image}")` }} />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#071b37] via-[#0b2346]/95 to-[#0b2346]/70" />
      <div className="mx-auto max-w-7xl">
        <Link href="/mbbs-study-abroad#destinations" className="text-sm font-semibold text-blue-100 hover:text-white">&larr; All MBBS destinations</Link>
        <div className="grid items-end gap-6 pt-5 lg:grid-cols-[1fr_350px]">
          <div>
            <p className="inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-100">Your medical journey abroad</p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">Study MBBS in<br /><span className="text-cyan-300">{country.name}</span></h1>
            <p className="mt-3 max-w-xl text-base leading-7 text-blue-50/85">Explore medical study options, compare universities and plan your next steps with guidance tailored to your goals.</p>
            <div className="mt-5 flex flex-wrap items-center gap-4"><LeadGenerationButton label="Get free counselling" variant="light" /><a href="#planning" className="text-sm font-semibold text-white underline decoration-white/50 underline-offset-4 hover:decoration-white">Explore the journey</a></div>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/10 p-6 backdrop-blur-sm">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-100">At a glance</p>
            <div className="mt-5 grid grid-cols-2 gap-4"><div><p className="text-sm text-blue-100">Sample fees</p><p className="mt-1 text-lg font-bold">{country.fee}</p></div><div><p className="text-sm text-blue-100">Sample duration</p><p className="mt-1 text-lg font-bold">{country.duration}</p></div></div>
            <p className="mt-5 border-t border-white/20 pt-4 text-xs leading-5 text-blue-100/80">Illustrative figures. Confirm current fees and duration with the institution.</p>
          </div>
        </div>
      </div>
    </section>
    <section id="planning" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">Your path forward</p>
      <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Plan your journey to {country.name}</h2>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">Take the next step with a clear view of what to research and prepare.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">{planningSteps.map((step) => <article key={step.number} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">{step.number}</span><h3 className="mt-5 text-lg font-bold text-slate-900">{step.title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{step.text}</p></article>)}</div>
      <div className="mt-10 flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-[#e6f2fc] p-6 sm:p-8"><div><h2 className="text-xl font-bold text-[#0b2346]">Ready to explore your options?</h2><p className="mt-2 text-sm text-slate-600">Talk to a counsellor about studying medicine in {country.name}.</p></div><LeadGenerationButton label="Get counselling" /></div>
    </section>
  </main>;
}

MbbsCountryPage.useDefaultLayout = true;
