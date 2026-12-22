import { useEffect, useRef, useState } from 'react';
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import MainApi from '@/util/MainApi';
import { getApiErrorMessage } from '@/util/profileHelpers';
import Swal from 'sweetalert2';

export default function EmailVerification({ email, token, onVerified, disabled }) {
  const [open, setOpen] = useState(false);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const send = async () => {
    setBusy('send');
    setError('');
    try {
      const { data } = await MainApi.post('/auth/registration/email/send-otp', { email: email.trim() }, { skipAuth: true });
      if (data?.success === false) {
        const requestError = new Error(data.message || 'Unable to send OTP.');
        requestError.response = { data };
        throw requestError;
      }
      if (mounted.current) {
        setOtp('');
        setOpen(false);
        setBusy('');
        await Swal.fire({ icon: 'success', text: data?.message || 'OTP sent to your email.', confirmButtonColor: '#1a56db' });
        if (mounted.current) setOpen(true);
      }
    } catch (err) {
      if (mounted.current) {
        setOpen(false);
        setBusy('');
        const details = err?.response?.data?.errors;
        const retrySeconds = Number(details?.retryAfterSeconds);
        const showCountdown = Number.isFinite(retrySeconds) && retrySeconds > 0;
        const retryAt = Date.now() + Math.ceil(retrySeconds) * 1000;
        const message = getApiErrorMessage(err, 'Unable to send OTP. Please try again.');
        const countdownText = () => {
          const remaining = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
          const hours = Math.floor(remaining / 3600);
          const minutes = Math.floor((remaining % 3600) / 60);
          const seconds = remaining % 60;
          return remaining > 0
            ? `Try again in ${hours > 0 ? `${hours}h ` : ''}${minutes}m ${String(seconds).padStart(2, '0')}s.`
            : 'You can try again now.';
        };
        let countdown;
        await Swal.fire({
          icon: 'error',
          text: showCountdown ? `${message}\n\n${countdownText()}` : message,
          confirmButtonColor: '#1a56db',
          ...(showCountdown ? {
            didOpen: () => {
              const content = Swal.getHtmlContainer();
              if (content) content.style.whiteSpace = 'pre-line';
              const updateCountdown = () => {
                const currentContent = Swal.getHtmlContainer();
                if (currentContent) currentContent.textContent = `${message}\n\n${countdownText()}`;
                if (Date.now() >= retryAt) clearInterval(countdown);
              };
              countdown = setInterval(updateCountdown, 1000);
            },
            willClose: () => clearInterval(countdown),
          } : {}),
        });
      }
    } finally { if (mounted.current) setBusy(''); }
  };

  const verify = async () => {
    setBusy('verify');
    setError('');
    try {
      const { data } = await MainApi.post('/auth/registration/email/verify-otp', { email: email.trim(), otp }, { skipAuth: true });
      if (data?.success === false) throw new Error(data.message || 'OTP verification failed.');
      const result = data?.data?.data ?? data?.data ?? data;
      const verificationToken = result?.emailVerificationToken ?? result?.verificationToken ?? result?.token;
      if (typeof verificationToken !== 'string' || !verificationToken.trim()) throw new Error('No email verification token was received. Please try again.');
      if (mounted.current) {
        onVerified(verificationToken);
        setOpen(false);
        setBusy('');
        await Swal.fire({ icon: 'success', text: data?.message || 'Email verified for registration.', confirmButtonColor: '#1a56db' });
      }
    } catch (err) {
      if (mounted.current) setError(getApiErrorMessage(err, 'OTP verification failed. Please try again.'));
    } finally { if (mounted.current) setBusy(''); }
  };

  return <>
    <Button type="button" size="small" onClick={send} aria-label={busy ? 'Email verification in progress' : token ? 'Email verified' : 'Verify email'} disabled={disabled || !!busy || !!token || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())} sx={{ minWidth: 46, height: 30, px: 1, mr: '-9px', bgcolor: '#1a56db', color: '#fff', borderRadius: 1, textTransform: 'none', fontWeight: 700, fontSize: 12, '&:hover': { bgcolor: '#1648b6' }, '&.Mui-disabled': { bgcolor: '#e5e7eb', color: '#4b5563' } }}>{busy ? <CircularProgress size={16} color="inherit" /> : token ? 'Verified' : 'Verify'}</Button>
    <Dialog open={open} onClose={busy ? undefined : () => setOpen(false)} maxWidth="xs" fullWidth>
      <DialogTitle>Verify email</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}>Enter the 6 digit OTP sent to {email.trim()}.</Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <TextField fullWidth autoFocus label="OTP" size="small" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} disabled={!!busy} />
      </DialogContent>
      <DialogActions>
        <Button type="button" onClick={send} disabled={!!busy} aria-label="Resend OTP">{busy === 'send' ? <CircularProgress size={16} color="inherit" /> : 'Resend OTP'}</Button>
        <Button type="button" variant="contained" onClick={verify} disabled={!!busy || otp.length !== 6} aria-label="Verify OTP">{busy === 'verify' ? <CircularProgress size={16} color="inherit" /> : 'Verify OTP'}</Button>
      </DialogActions>
    </Dialog>
  </>;
}
