import { useState } from "react";
import Image from "next/image";
import campusFallback from "@/images/university-fallback-campus.png";
import { countryPartnerTiles, universityPartnerTiles } from "./mbbsData";

function PartnerImage({ partner }) {
  const [failed, setFailed] = useState(false);
  return <Image src={failed ? campusFallback : partner.image} alt="" fill unoptimized sizes="(min-width: 640px) 288px, 240px" className="rounded-xl object-cover p-1.5" onError={() => setFailed(true)} />;
}

function MarqueeRow({ items }) {
  return (
    <div className="mbbs-marquee overflow-hidden">
      <div className="mbbs-marquee-track">
        {[...items, ...items].map((partner, index) => (
          <div
            key={`${partner.name}-${index}`}
            className="relative h-40 w-60 shrink-0 overflow-hidden rounded-xl bg-white p-1.5 shadow-[0_10px_22px_rgba(8,47,73,0.10)] sm:h-48 sm:w-72"
          >
            <PartnerImage partner={partner} />
            <span className="absolute inset-x-1.5 bottom-1.5 rounded-b-lg bg-gradient-to-t from-slate-950/85 to-transparent px-3 pb-3 pt-8 text-sm font-semibold text-white">{partner.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MbbsPartnerMarqueeSection() {
  return (
    <section className="overflow-hidden bg-gradient-to-br from-[#eafcff] via-[#e8f8ff] to-[#dceeff] px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="text-center">
          <h2 className="text-xl font-bold leading-tight text-[#062c53] sm:text-2xl">
            Our Partner Universities &amp; Countries
          </h2>
          <div className="mx-auto mt-4 h-1 w-24 rounded-full bg-teal-400" />
        </div>

        <div className="mt-10">
          <MarqueeRow items={[
            ...countryPartnerTiles,
            ...universityPartnerTiles,
          ]} />
        </div>
      </div>
    </section>
  );
}
