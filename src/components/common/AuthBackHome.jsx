import Link from 'next/link';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';

export default function AuthBackHome() {
  return (
    <div className="absolute left-4 top-4 z-10">
      <Link href="/" aria-label="Back to home" title="Back to home" className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#1f2a77] transition hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
        <ArrowBackRoundedIcon fontSize="small" />
      </Link>
    </div>
  );
}
