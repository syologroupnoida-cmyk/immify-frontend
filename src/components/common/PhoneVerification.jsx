import { useEffect, useRef, useState } from 'react';
import { Button, CircularProgress } from '@mui/material';
import Swal from 'sweetalert2';
import MainApi from '@/util/MainApi';

let scriptPromise;

function loadWidget() {
  if (typeof window.initSendOTP === 'function') return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const urls = ['https://verify.msg91.com/otp-provider.js', 'https://verify.phone91.com/otp-provider.js'];
    const attempt = () => {
      if (!urls.length) { reject(new Error('Unable to load the OTP service.')); return; }
      const script = document.createElement('script');
      script.src = urls.shift();
      script.async = true;
      let settled = false;
      const timer = window.setTimeout(() => finish(false), 10000);
      const finish = (success) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        if (success && typeof window.initSendOTP === 'function') resolve();
        else { script.remove(); attempt(); }
      };
      script.onload = () => finish(true);
      script.onerror = () => finish(false);
      document.head.appendChild(script);
    };
    attempt();
  }).catch((error) => { scriptPromise = undefined; throw error; });
  return scriptPromise;
}

export default function PhoneVerification({ phone, token, onVerified, disabled }) {
  const [loading, setLoading] = useState(false);
  const currentPhone = useRef(phone);
  const mounted = useRef(false);
  useEffect(() => { currentPhone.current = phone; }, [phone]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const verify = async () => {
    const requestedPhone = phone;
    setLoading(true);
    try {
      const response = await MainApi.post('/auth/registration/phone/check-availability', { phone: requestedPhone }, { skipAuth: true });
      const payload = response.data;
      const data = payload?.data?.data ?? payload?.data ?? payload;
      const available = typeof data === 'boolean' ? data : data?.available ?? data?.isAvailable ?? data?.phoneAvailable ?? data?.isPhoneAvailable;
      const exists = data?.exists ?? data?.isExisting ?? data?.isRegistered ?? data?.alreadyExists;
      if (payload?.success === false || available === false || exists === true) throw new Error(payload?.message || 'This phone number is already registered.');
      if (available !== true && exists !== false) throw new Error('Unable to confirm phone number availability.');
      let widgetId = process.env.NEXT_PUBLIC_MSG91_WIDGET_ID;
      let tokenAuth = process.env.NEXT_PUBLIC_MSG91_TOKEN_AUTH;
      if (!widgetId || !tokenAuth) {
        const configResponse = await fetch('/api/mobile-otp-config', { cache: 'no-store' });
        if (configResponse.ok) {
          const config = await configResponse.json();
          widgetId = config.widgetId;
          tokenAuth = config.tokenAuth;
        }
      }
      if (!widgetId || !tokenAuth) throw new Error('Mobile verification is not configured.');
      await loadWidget();
      if (!mounted.current || currentPhone.current !== requestedPhone) return;
      window.initSendOTP({
        widgetId, tokenAuth, identifier: `91${requestedPhone}`,
        success: (result) => {
          if (!mounted.current || currentPhone.current !== requestedPhone) return;
          let value = result;
          if (typeof value === 'string') {
            try { value = JSON.parse(value); } catch { /* The widget can return a token string. */ }
          }
          const verificationToken = typeof value === 'string' ? value : value?.message ?? value?.accessToken ?? value?.token ?? value?.data?.accessToken ?? value?.data?.token;
          if (typeof verificationToken !== 'string' || !verificationToken) {
            Swal.fire('Mobile verification failed', 'No verification token was received.', 'error');
            return;
          }
          onVerified(verificationToken, requestedPhone);
        },
        failure: (error) => { if (mounted.current) Swal.fire('Mobile verification failed', error?.message || 'Please try again.', 'error'); },
      });
    } catch (error) {
      if (mounted.current) Swal.fire('Mobile verification failed', error?.response?.data?.message || error.message || 'Please try again.', 'error');
    } finally { if (mounted.current) setLoading(false); }
  };

  return <Button type="button" size="small" onClick={verify} aria-label={loading ? 'Checking phone number' : token ? 'Phone number verified' : 'Verify phone number'} disabled={disabled || loading || !!token || !/^[6-9]\d{9}$/.test(phone)} sx={{ minWidth: 46, height: 30, px: 1, mr: '-9px', bgcolor: '#1a56db', color: '#fff', borderRadius: 1, textTransform: 'none', fontWeight: 700, fontSize: 12, '&:hover': { bgcolor: '#1648b6' }, '&.Mui-disabled': { bgcolor: '#e5e7eb', color: '#4b5563' } }}>{loading ? <CircularProgress size={16} color="inherit" /> : token ? 'Verified' : 'Verify'}</Button>;
}
