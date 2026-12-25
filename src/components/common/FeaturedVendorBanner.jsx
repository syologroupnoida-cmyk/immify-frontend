import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import VendorImage from '@/components/common/VendorImage';
import { fetchDirectoryPage } from '@/util/vendorDirectory';

export default function FeaturedVendorBanner() {
  const [vendors, setVendors] = useState([]);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchDirectoryPage({ take: 20 }).then(({ items }) => {
      if (!active) return;
      const eligible = items.filter((vendor) => vendor?.id && vendor.companyName?.trim());
      eligible.sort((a, b) => {
        const rating = (vendor) => vendor.rating != null && Number.isFinite(Number(vendor.rating)) ? Number(vendor.rating) : -1;
        return rating(b) - rating(a);
      });
      setVendors(eligible.slice(0, 8));
    }).catch(() => { if (active) setVendors([]); });
    return () => { active = false; };
  }, []);

  if (dismissed || !vendors.length) return null;

  return <aside aria-label="Christmas provider offers" className="relative mx-auto mb-5 mt-1 w-[calc(100%-16px)] max-w-[1600px] overflow-hidden rounded-2xl bg-[#17215f] text-white shadow-lg sm:w-[calc(100%-24px)]">
    <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "linear-gradient(90deg, rgba(10, 22, 65, 0.87), rgba(14, 32, 84, 0.74) 58%, rgba(14, 32, 84, 0.38)), url('/images/christmas-provider-banner.png')" }} />
    <div aria-hidden="true" className="christmas-snow pointer-events-none absolute inset-0" />
    <button type="button" onClick={() => setDismissed(true)} aria-label="Close provider banner" className="absolute right-0 top-0 z-10 flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><CloseRoundedIcon fontSize="small" /></button>
    <div className="relative flex flex-col gap-3 px-5 py-4 sm:px-7 lg:flex-row lg:items-center lg:gap-8">
      <div className="flex max-w-sm shrink-0 items-center gap-3 pr-8 lg:w-80">
        <Image src="/images/christmas-santa-tree.png" alt="" aria-hidden="true" width={92} height={92} className="christmas-decoration h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20" />
        <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-200">25 December · Christmas</p>
        <h2 className="mt-1 text-xl font-bold sm:text-2xl">Explore Christmas offers</h2>
        <p className="mt-1 text-sm leading-5 text-blue-100">Discover providers and contact them for their latest offers.</p>
        </div>
      </div>
      <div className="vendor-banner-viewport min-w-0 flex-1 overflow-x-auto py-1" aria-label="Providers">
        <div className="vendor-banner-track">
          {[false, true].map((duplicate) => <div key={String(duplicate)} className="vendor-banner-group" aria-hidden={duplicate || undefined}>
            {vendors.map((vendor) => <Link key={vendor.id} href={`/providers/${encodeURIComponent(vendor.id)}`} tabIndex={duplicate ? -1 : undefined} className="flex w-56 shrink-0 items-center gap-3 rounded-xl border border-white/25 bg-white/15 p-3 backdrop-blur-sm transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              <span className="relative h-12 w-12 shrink-0"><span className="absolute inset-0 overflow-hidden rounded-lg bg-white"><VendorImage src={vendor.imageUrl || vendor.profileImageUrl || vendor.logoUrl || vendor.companyLogoUrl || vendor.avatarUrl} alt="" fill unoptimized sizes="48px" className="object-cover" /></span><Image src="/images/christmas-santa-tree.png" alt="" aria-hidden="true" width={30} height={30} className="absolute -bottom-2 -right-2 h-7 w-7 object-contain drop-shadow-md" /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{vendor.companyName}</span><span className="mt-1 block truncate text-xs text-blue-100">{vendor.category || 'View provider'}</span></span>
              <ArrowForwardRoundedIcon sx={{ fontSize: 17, flexShrink: 0 }} />
            </Link>)}
          </div>)}
        </div>
      </div>
    </div>
  </aside>;
}
