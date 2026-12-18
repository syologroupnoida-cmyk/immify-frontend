import Link from "next/link";
import Image from "next/image";
import ImmifyLogo from "@/images/immify-logo.png";

const linkGroups = [
  {
    title: "Partner program",
    links: [
      { label: "Overview", href: "/partner#partner-home" },
      { label: "Why partner with us", href: "/partner#why-partner" },
      { label: "How it works", href: "/partner#how-it-works" },
      { label: "Who can join", href: "/partner#partner-types" },
    ],
  },
  {
    title: "Get started",
    links: [
      { label: "Become a partner", href: "/partner/sign-up" },
      { label: "Partner login", href: "/partner/login" },
      { label: "Contact us", href: "/contact" },
    ],
  },
  {
    title: "Explore Immify",
    links: [
      { label: "Visit Immify", href: "/" },
      { label: "Resources", href: "/blog" },
      { label: "Privacy policy", href: "/privacy-policy" },
      { label: "Platform disclaimer", href: "/legal" },
    ],
  },
];

export default function PartnerFooter() {
  return (
    <footer className="bg-[#111a4f] text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-12 lg:py-16">
          <div className="max-w-sm">
            <Link href="/partner" aria-label="Immify partner home" className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white"><Image src={ImmifyLogo} alt="" width={48} height={48} className="h-full w-full scale-[1.9] rounded-full object-contain" /></span>
              <span className="text-base font-bold">Immify Partner Network</span>
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-7 text-blue-100/80">Connecting immigration and education professionals with people planning their future across borders.</p>
          </div>
          {linkGroups.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2 className="text-sm font-bold text-white">{title}</h2>
              <ul className="mt-5 space-y-3">
                {links.map(({ label, href }) => <li key={href}><Link href={href} className="inline-block rounded text-sm leading-6 text-blue-100/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{label}</Link></li>)}
              </ul>
            </nav>
          ))}
        </div>
        <div className="border-t border-white/15 py-5 text-center text-xs leading-5 text-blue-100/70">
          <p>&copy; {new Date().getFullYear()} Immify. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
