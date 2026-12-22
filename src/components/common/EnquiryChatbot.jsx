import { useEffect, useRef, useState } from 'react';
import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import SupportAgentRounded from '@mui/icons-material/SupportAgentRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import SendRounded from '@mui/icons-material/SendRounded';
import CircularProgress from '@mui/material/CircularProgress';
import MainApi from '@/util/MainApi';

const questions = [
  { text: 'Please enter your name.', placeholder: 'Enter your name', label: 'Your name', maxLength: 120 },
  { text: 'What is your phone number?', placeholder: 'Enter your phone number', label: 'Phone number', type: 'tel', maxLength: 10 },
  { text: 'What is your email address?', placeholder: 'Enter your email address', label: 'Email address', type: 'email', maxLength: 254 },
  { text: 'How can we help you?', placeholder: 'Enter your message', label: 'Your message', maxLength: 2000 },
];

function BotMessage({ children }) {
  return <div className="flex items-start gap-2"><span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700"><SupportAgentRounded sx={{ fontSize: 17 }} /></span><p className="max-w-[85%] whitespace-pre-wrap break-words rounded-xl bg-white px-4 py-3 text-sm leading-relaxed text-slate-800 shadow-sm">{children}</p></div>;
}

function playOpenSound() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    const context = new AudioContext();
    if (context.state !== 'running') {
      context.close().catch(() => {});
      return;
    }
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = 700;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.18);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.onended = () => { context.close().catch(() => {}); };
    oscillator.start();
    oscillator.stop(context.currentTime + 0.18);
  } catch {
    // The chat remains usable if the browser cannot play audio.
  }
}

export default function EnquiryChatbot() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [sending, setSending] = useState(false);
  const [responseMessage, setResponseMessage] = useState('');
  const timerRef = useRef(null);
  const sendingRef = useRef(false);
  const transcriptRef = useRef(null);
  const chatRef = useRef(null);
  const autoOpenTimer = useRef(null);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);
  useEffect(() => {
    autoOpenTimer.current = window.setTimeout(() => {
      setOpen(true);
      playOpenSound();
    }, 5000);
    return () => window.clearTimeout(autoOpenTimer.current);
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsideClick = (event) => {
      if (chatRef.current && !chatRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);
  useEffect(() => {
    if (open && transcriptRef.current) transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
  }, [open, step, answers, waiting, sending, responseMessage]);

  const submit = async (event) => {
    event.preventDefault();
    if (waiting || sendingRef.current || responseMessage) return;
    const value = draft.trim();
    if (!value) { setError('Please enter your answer.'); return; }
    if (step === 1 && !/^\d{10}$/.test(value)) { setError('Please enter a 10-digit phone number.'); return; }
    if (step === 2 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { setError('Please enter a valid email address.'); return; }
    setError('');
    const nextAnswers = [...answers, value];
    setAnswers(nextAnswers);
    setDraft('');
    if (step < questions.length - 1) {
      setWaiting(true);
      timerRef.current = window.setTimeout(() => { setStep((current) => current + 1); setWaiting(false); }, 2200);
      return;
    }

    sendingRef.current = true;
    setSending(true);
    try {
      const { data } = await MainApi.post('/contact-us', {
        name: nextAnswers[0], phone: nextAnswers[1], email: nextAnswers[2], message: nextAnswers[3],
      }, { skipAuth: true, suppressAuthRedirect: true });
      if (data?.success === false) throw new Error(data.message || 'Unable to send your enquiry.');
      const message = typeof data === 'string' ? data : data?.message || data?.data?.message;
      setResponseMessage(typeof message === 'string' && message.trim() ? message : 'Thank you! Your enquiry has been sent.');
    } catch (err) {
      const message = err?.response?.data?.message || err.message;
      setError(typeof message === 'string' && message.trim() ? message : 'Unable to send your enquiry. Please try again.');
      setAnswers(answers);
      setDraft(value);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const restart = () => {
    window.clearTimeout(timerRef.current);
    setStep(0); setAnswers([]); setDraft(''); setError(''); setWaiting(false); setResponseMessage('');
  };
  const question = questions[step];

  return (
    <div ref={chatRef} className="fixed bottom-[72px] right-3 z-[1500] sm:bottom-[76px] sm:right-5">
      {open && <section aria-label="Enquiry chat" className="mb-3 flex h-[min(560px,calc(100dvh-148px))] w-[min(380px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:h-[min(560px,calc(100dvh-152px))]">
        <header className="flex items-center gap-3 bg-[#1a56db] px-4 py-4 text-white">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20"><SupportAgentRounded /></span>
          <div className="flex-1"><h2 className="text-base font-bold">Immify Support</h2><p className="flex items-center gap-1.5 text-xs text-blue-100"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-green-400" />Online</p></div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close enquiry chat" className="cursor-pointer rounded p-1 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"><CloseRounded /></button>
        </header>
        <div ref={transcriptRef} className="flex-1 space-y-4 overflow-y-auto bg-slate-100 p-4" aria-live="polite" aria-relevant="additions text">
          <p className="text-center text-xs text-slate-500">Today</p>
          <BotMessage>Hello! Welcome to Immify Support. Please provide your contact details so our team can assist you.</BotMessage>
          {questions.slice(0, step + 1).map((item, index) => <div key={item.label} className="space-y-3">
            <BotMessage>{item.text}</BotMessage>
            {answers[index] && <div className="flex w-full justify-end"><p className="max-w-[85%] whitespace-pre-wrap break-words rounded-xl rounded-tr-sm bg-blue-600 px-4 py-3 text-sm text-white">{answers[index]}</p></div>}
          </div>)}
          {(waiting || sending) && <div className="flex items-start gap-2" role="status" aria-label="Immify Support is typing">
            <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700"><SupportAgentRounded sx={{ fontSize: 17 }} /></span>
            <span aria-hidden="true" className="flex items-center gap-1 rounded-xl bg-white px-4 py-4 shadow-sm">
              {[0, 150, 300].map((delay) => <span key={delay} className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 motion-reduce:animate-none" style={{ animationDelay: `${delay}ms` }} />)}
            </span>
          </div>}
          {responseMessage && <BotMessage>{responseMessage}</BotMessage>}
        </div>
        <div className="border-t border-slate-200 bg-white p-3">
          {responseMessage ? <button type="button" onClick={restart} className="w-full cursor-pointer rounded-full bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800">Start again</button> : <form onSubmit={submit} className="space-y-2">
            <div className="flex items-center gap-2">
              <input className="min-w-0 flex-1 rounded-full border border-slate-300 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" aria-label={question.label} type={question.type || 'text'} inputMode={step === 1 ? 'numeric' : undefined} placeholder={waiting ? 'Please wait…' : question.placeholder} value={draft} onChange={(event) => { setDraft(event.target.value); setError(''); }} maxLength={question.maxLength} disabled={waiting || sending} />
              <button type="submit" aria-label="Send message" disabled={waiting || sending || !draft.trim()} className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-blue-700 text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500">{sending ? <CircularProgress size={18} color="inherit" /> : <SendRounded sx={{ fontSize: 20 }} />}</button>
            </div>
            {step === 3 && <p className="px-2 text-xs text-slate-500">By sending, you agree to be contacted about your enquiry.</p>}
            {error && <p role="alert" className="px-2 text-xs text-red-700">{error}</p>}
          </form>}
        </div>
      </section>}
      <button type="button" aria-label={open ? 'Close enquiry chat' : 'Open enquiry chat'} aria-expanded={open} onClick={() => { window.clearTimeout(autoOpenTimer.current); if (!open) playOpenSound(); setOpen(!open); }} className="ml-auto flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[#1a56db] text-white shadow-lg hover:bg-[#1648b6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">{open ? <CloseRounded /> : <ChatBubbleOutlineRounded />}</button>
    </div>
  );
}
