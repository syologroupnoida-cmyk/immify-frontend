import { useEffect, useRef, useState } from 'react';
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import MainApi from '@/util/MainApi';
import { getApiErrorMessage } from '@/util/profileHelpers';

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
      if (data?.success === false) throw new Error(data.message || 'Unable to send OTP.');
      if (mounted.current) { setOtp(''); setOpen(true); }
    } catch (err) {
      if (mounted.current) { setError(getApiErrorMessage(err, 'Unable to send OTP. Please try again.')); setOpen(true); }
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
      if (mounted.current) { onVerified(verificationToken); setOpen(false); }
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
