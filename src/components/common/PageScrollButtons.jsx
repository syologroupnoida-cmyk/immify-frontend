import { useEffect, useState } from 'react';
import { KeyboardArrowDown, KeyboardArrowUp } from '@mui/icons-material';

export default function PageScrollButtons() {
  const [position, setPosition] = useState({ canScrollUp: false, canScrollDown: false });

  useEffect(() => {
    const update = () => {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      setPosition({ canScrollUp: window.scrollY > 1, canScrollDown: window.scrollY < maxScroll - 1 });
    };
    const frame = window.requestAnimationFrame(update);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(document.body);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      observer?.disconnect();
    };
  }, []);

  if (!position.canScrollUp && !position.canScrollDown) return null;

  const scrollTo = (top) => window.scrollTo({
    top,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
  const buttonClass = 'flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#1a56db] text-white shadow-lg transition-colors hover:bg-[#1648b6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a56db] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500';

  return (
    <nav aria-label="Page scrolling" className="fixed bottom-5 right-4 z-40 sm:bottom-6 sm:right-6">
      <button type="button" aria-label={position.canScrollUp ? 'Scroll to top' : 'Scroll to bottom'} onClick={() => scrollTo(position.canScrollUp ? 0 : document.documentElement.scrollHeight)} className={buttonClass}>
        {position.canScrollUp ? <KeyboardArrowUp /> : <KeyboardArrowDown />}
      </button>
    </nav>
  );
}
