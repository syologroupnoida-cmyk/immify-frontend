'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Checkbox,
  FormControlLabel,
  Dialog,
  DialogContent,
  FormControl,
  InputLabel,
  InputAdornment,
  MenuItem,
  TextField,
  Select,
  Slide,
  Typography,
  useMediaQuery,
} from '@mui/material';
import {
  Close as CloseIcon,
  Send as SendIcon,
  ShieldOutlined,
  BoltOutlined,
  HeadsetMicOutlined,
  WorkOutlineOutlined as WorkOutline,
  SettingsOutlined,
  PersonOutlineOutlined as PersonOutline,
  EmailOutlined,
  PhoneOutlined,
  ChatBubbleOutlineOutlined as ChatBubbleOutline,
  ChevronRight,
  Refresh,
} from '@mui/icons-material';
import Image from 'next/image';
import Link from 'next/link';
import Swal from 'sweetalert2';
import MainApi from '@/util/MainApi';
import LeadModalImage from '@/images/lead-consultation-travel.png';
import QuoteLocationFields from '@/components/common/QuoteLocationFields';
import CaptchaImage, { generateCaptcha } from '@/components/common/CaptchaImage';
import SiteLogo from '@/images/site-logo.png';

const CATEGORY_ENDPOINT = '/service-categories';
const LEADS_ENDPOINT = '/leads';
const getQuoteModalContainer = () => document.getElementById('quote-modal-root');
const serviceMenuProps = { disableScrollLock: true };
const initialFormData = {
  categoryId: '',
  serviceId: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  country: 'India',
  state: '',
  city: '',
  message: '',
  termsAccepted: false,
};


function getFirstArray(...values) {
  return values.find((value) => Array.isArray(value) && value.length > 0) || [];
}

function getCategoryId(category) {
  return String(category?.serviceCategoryId || category?.categoryId || category?.id || category?._id || category?.uuid || '');
}

function getCategoryName(category) {
  return category?.name || category?.categoryName || category?.title || 'Unnamed Category';
}

function getServiceId(service) {
  if (typeof service === 'string') return '';
  return String(service?.serviceId || service?.id || service?._id || service?.uuid || '');
}

function getServiceName(service) {
  if (typeof service === 'string') return service;
  return service?.name || service?.serviceName || service?.title || 'Unnamed Service';
}

function getCategoryServices(category) {
  return getFirstArray(
    category?.services,
    category?.serviceItems,
    category?.children,
    category?.data?.services
  ).map((service) => ({
    id: getServiceId(service),
    name: getServiceName(service),
    raw: service,
  })).filter((service) => service.id && service.name);
}

function normalizeServices(responseData) {
  const data = responseData?.data ?? responseData ?? {};
  const nestedData = data?.data ?? data ?? {};
  const serviceList = getFirstArray(
    data?.services,
    data?.service,
    data?.serviceList,
    data?.serviceItems,
    data?.service_items,
    data?.children,
    data?.data?.services,
    data?.data?.service,
    data?.data?.serviceList,
    data?.data?.serviceItems,
    nestedData?.services,
    nestedData?.service,
    nestedData?.serviceList,
    nestedData?.serviceItems,
    Array.isArray(data) ? data : [],
    Array.isArray(nestedData) ? nestedData : []
  );

  return serviceList.map((service) => ({
    id: getServiceId(service),
    name: getServiceName(service),
    raw: service,
  })).filter((service) => service.id && service.name);
}

function dedupeByIdOrName(items) {
  const seen = new Set();

  return items.filter((item) => {
    const key = item.id ? `id:${item.id}` : `name:${item.name.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function normalizeCategories(responseData) {
  const data = responseData?.data ?? responseData ?? {};
  const categories = getFirstArray(
    data,
    data?.data,
    data?.items,
    data?.results,
    data?.categories,
    data?.serviceCategories,
    data?.data?.items,
    data?.data?.results,
    data?.data?.categories,
    data?.data?.serviceCategories
  );

  return dedupeByIdOrName(categories.map((category) => ({
    id: getCategoryId(category),
    name: getCategoryName(category),
    services: dedupeByIdOrName(getCategoryServices(category)),
    raw: category,
  })).filter((category) => category.id && category.name));
}

function validateForm(formData) {
  const nextErrors = {};

  if (!formData.categoryId) nextErrors.categoryId = 'Select service category';
  if (!formData.serviceId) nextErrors.serviceId = 'Select service';
  if (!formData.firstName.trim()) nextErrors.firstName = 'First name is required';
  if (!formData.lastName.trim()) nextErrors.lastName = 'Last name is required';
  if (!formData.email.trim()) {
    nextErrors.email = 'Email is required';
  } else if (!/^\S+@\S+\.\S+$/.test(formData.email.trim())) {
    nextErrors.email = 'Enter a valid email';
  }
  if (!formData.phone.trim()) nextErrors.phone = 'Phone is required';
  if (!formData.country.trim()) nextErrors.country = 'Country is required';
  if (!formData.state.trim()) nextErrors.state = 'State is required';
  if (!formData.city.trim()) nextErrors.city = 'City is required';
  if (!formData.termsAccepted) nextErrors.termsAccepted = 'Accept the terms to submit';

  return nextErrors;
}

const SlideDown = React.forwardRef(function SlideDown(props, ref) {
  return <Slide direction="down" ref={ref} {...props} />;
});

export default function LeadGenerationModal({ open, onClose, onExited, initialValues = {} }) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [formData, setFormData] = useState(() => ({ ...initialFormData, ...initialValues, termsAccepted: false }));
  const [categories, setCategories] = useState([]);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [serviceLoading, setServiceLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [loadError, setLoadError] = useState('');
  const [captchaCode, setCaptchaCode] = useState('');
  const [captchaInput, setCaptchaInput] = useState('');
  const prefilledCategoryLoaded = useRef(false);

  useEffect(() => {
    let active = true;
    if (open) queueMicrotask(() => {
      if (active) {
        setCaptchaCode(generateCaptcha());
        setCaptchaInput('');
      }
    });
    return () => { active = false; };
  }, [open]);

  const selectedCategory = useMemo(
    () => categories.find((category) => category.id === formData.categoryId),
    [categories, formData.categoryId]
  );
  const services = selectedCategory?.services || [];
  const isRequiredFormComplete = useMemo(() => (
    Boolean(
      formData.categoryId
      && formData.serviceId
      && formData.firstName.trim()
      && formData.lastName.trim()
      && formData.email.trim()
      && formData.phone.trim()
      && formData.country.trim()
      && formData.state.trim()
      && formData.city.trim()
      && formData.termsAccepted
      && captchaInput.trim()
    )
  ), [formData, captchaInput]);

  useEffect(() => {
    if (!open || categories.length > 0) return;

    let isMounted = true;

    async function loadCategories() {
      setCategoryLoading(true);
      setLoadError('');

      try {
        const response = await MainApi.get(CATEGORY_ENDPOINT, {
          skipAuth: true,
          suppressAuthRedirect: true,
        });

        if (isMounted) {
          setCategories(normalizeCategories(response?.data));
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(error?.response?.data?.message || error?.message || 'Unable to load service categories.');
          setCategories([]);
        }
      } finally {
        if (isMounted) {
          setCategoryLoading(false);
        }
      }
    }

    loadCategories();

    return () => {
      isMounted = false;
    };
  }, [categories.length, open]);

  useEffect(() => {
    const categoryId = initialValues.categoryId;
    if (!open || !categoryId || categories.length === 0) return undefined;
    const category = categories.find((item) => item.id === categoryId);
    if (!category || category.services.length > 0 || prefilledCategoryLoaded.current) return undefined;
    prefilledCategoryLoaded.current = true;
    let active = true;
    setServiceLoading(true);
    MainApi.get(`${CATEGORY_ENDPOINT}/${encodeURIComponent(categoryId)}`, { skipAuth: true, suppressAuthRedirect: true })
      .then((response) => {
        if (!active) return;
        const detail = normalizeCategories(response?.data)[0];
        const nextServices = detail?.services?.length ? detail.services : normalizeServices(response?.data);
        setServiceLoading(false);
        setCategories((current) => current.map((item) => item.id === categoryId ? { ...item, services: nextServices } : item));
      })
      .catch(() => { if (active) setLoadError('Unable to load services for the selected category.'); })
      .finally(() => { if (active) setServiceLoading(false); });
    return () => { active = false; };
  }, [open, initialValues.categoryId, categories]);

  const fetchCategoryServices = async (categoryId) => {
    const category = categories.find((item) => item.id === categoryId);

    if (!category) return;

    setServiceLoading(true);
    try {
      const response = await MainApi.get(`${CATEGORY_ENDPOINT}/${categoryId}`, {
        skipAuth: true,
        suppressAuthRedirect: true,
      });
      const normalized = normalizeCategories(response?.data);
      const detailCategory = normalized[0];
      const responseServices = normalizeServices(response?.data);
      const nextServices = detailCategory?.services?.length > 0
        ? detailCategory.services
        : responseServices.length > 0
          ? responseServices
          : category.services;

      setCategories((current) => current.map((item) => (
        item.id === categoryId ? { ...item, services: nextServices } : item
      )));
    } catch {
      setCategories((current) => current.map((item) => (
        item.id === categoryId ? { ...item, services: [] } : item
      )));
    } finally {
      setServiceLoading(false);
    }
  };

  const handleChange = (field) => (event) => {
    const value = event.target.value;

    setFormData((current) => ({
      ...current,
      [field]: value,
      ...(field === 'categoryId' ? { serviceId: '' } : {}),
    }));

    setErrors((current) => ({ ...current, [field]: '' }));

    if (field === 'categoryId' && value) {
      fetchCategoryServices(value);
    }
  };


  const handleClose = () => {
    if (submitLoading) return;
    onClose?.();
  };

  const handleDialogClose = (event, reason) => {
    if (reason === 'backdropClick' || reason === 'escapeKeyDown') return;
    handleClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = validateForm(formData);
    if (!captchaCode || captchaInput.trim().toUpperCase() !== captchaCode) nextErrors.captcha = 'Enter the characters shown in the image.';
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setSubmitLoading(true);
    try {
      const payload = {
        categoryId: formData.categoryId,
        serviceId: formData.serviceId,
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        country: formData.country.trim(),
        state: formData.state.trim(),
        city: formData.city.trim(),
        message: formData.message.trim(),
        metadata: { termsAccepted: formData.termsAccepted },
      };

      const response = await MainApi.post(LEADS_ENDPOINT, payload, {
        skipAuth: true,
        suppressAuthRedirect: true,
      });

      if (response?.data?.success === false) throw new Error(response.data.message || 'Unable to submit your enquiry.');
      setFormData(initialFormData);
      setErrors({});
      onClose?.();

      await Swal.fire({
        icon: 'success',
        title: 'Success!',
        text: response?.data?.message || 'Your enquiry has been submitted successfully.',
        confirmButtonColor: '#1f2a77',
        customClass: {
          container: 'lead-modal-swal-container',
        },
      });
    } catch (error) {
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: error?.response?.data?.message || error?.message || 'Unable to submit your enquiry.',
        confirmButtonColor: '#1f2a77',
        customClass: {
          container: 'lead-modal-swal-container',
        },
      });
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <>
      <style jsx global>{`
        .lead-modal-swal-container {
          z-index: 2500 !important;
        }
      `}</style>
      <Dialog
        open={open}
        onClose={handleDialogClose}
        slots={{ transition: SlideDown }}
        transitionDuration={reducedMotion ? 0 : { enter: 500, exit: 300 }}
        container={getQuoteModalContainer}
        aria-modal={false}
        disableEnforceFocus
        disableEscapeKeyDown
        disableScrollLock
        maxWidth={false}
        slotProps={{
          transition: { onExited },
          backdrop: { sx: { backdropFilter: 'blur(3px)', backgroundColor: 'rgba(15, 23, 42, 0.4)' } },
          paper: { sx: { width: { xs: '94vw', md: '72vw' }, maxWidth: 980, maxHeight: 'calc(100dvh - 32px)', m: 0, borderRadius: '18px', overflow: 'hidden' } },
        }}
      >
        <DialogContent sx={{ p: 0, position: 'relative', overflowY: 'auto' }}>
          <Button
            onClick={handleClose}
            disabled={submitLoading}
            sx={{
              position: 'absolute',
              top: 12,
              right: 12,
              zIndex: 4,
              minWidth: 0,
              width: 34,
              height: 34,
              borderRadius: '50%',
              bgcolor: 'rgba(255,255,255,0.92)',
              color: '#172033',
              boxShadow: '0 8px 20px rgba(15, 23, 42, 0.12)',
              '&:hover': { bgcolor: '#fff' },
            }}
            aria-label="Close lead form"
          >
            <CloseIcon fontSize="small" />
          </Button>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '44% 56%' },
              bgcolor: '#fff',
            }}
          >
            <Box
              sx={{
                position: 'relative',
                display: { xs: 'none', md: 'block' },
                minHeight: 610,
                bgcolor: '#eef3ff',
                overflow: 'hidden',
                '&::after': {
                  content: '""',
                  position: 'absolute',
                  inset: 0,
                  zIndex: 3,
                  pointerEvents: 'none',
                  background: 'linear-gradient(to right, transparent 42%, rgba(255,255,255,0.18) 60%, rgba(255,255,255,0.68) 83%, #fff 100%)',
                },
              }}
            >
              <Image
                src={LeadModalImage}
                alt="Immify lead generation"
                fill
                sizes="450px"
                style={{ objectFit: 'cover', objectPosition: 'center' }}
              />
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(180deg, rgba(13,67,148,0.03) 35%, rgba(3,32,98,0.88) 100%)',
                }}
              />
              <Box
                sx={{
                  position: 'absolute',
                  top: 18,
                  left: 18,
                  zIndex: 2,
                  width: 82,
                  height: 82,
                  borderRadius: '50%',
                  bgcolor: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 10px 24px rgba(15,23,42,0.18)',
                }}
              >
                <Image
                  src={SiteLogo}
                  alt="Immify"
                  width={72}
                  height={72}
                  style={{ width: 72, height: 72, objectFit: 'contain' }}
                />
              </Box>
              <Box
                sx={{
                  position: 'absolute',
                  top: 115,
                  left: 18,
                  zIndex: 2,
                  width: '64%',
                  display: 'grid',
                  gap: 1,
                }}
              >
                {[
                  { label: 'Trusted consultancy', icon: ShieldOutlined },
                  { label: 'Fast & reliable support', icon: BoltOutlined },
                  { label: 'Expert guidance', icon: HeadsetMicOutlined },
                ].map((item) => (
                  <Box
                    key={item.label}
                    sx={{
                      minHeight: 46,
                      bgcolor: 'rgba(255,255,255,0.92)',
                      backdropFilter: 'blur(10px)',
                      borderRadius: '24px',
                      px: 1.5,
                      py: 0.9,
                      color: '#1f2a77',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    <item.icon sx={{ fontSize: 22, color: '#1a56db' }} />
                    <Typography sx={{ fontSize: 12, fontWeight: 700, lineHeight: 1.25 }}>{item.label}</Typography>
                  </Box>
                ))}
              </Box>
              <Box
                sx={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: '100%',
                  p: 3,
                  color: '#fff',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                }}
              >
                <Typography sx={{ mt: 1, fontSize: 25, lineHeight: 1.18, fontWeight: 800 }}>
                  Get matched with the <Box component="span" sx={{ color: '#ffca28', fontStyle: 'italic' }}>right consultant.</Box>
                </Typography>
                <Box sx={{ mt: 2, display: 'grid', gap: 1 }}>
                  {['Verified service categories', 'Quick enquiry routing', 'Clear next steps'].map((item) => (
                    <Box key={item} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box
                        component="span"
                        sx={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          bgcolor: '#ffca28',
                          color: '#1f2a77',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 13,
                          fontWeight: 900,
                          lineHeight: 1,
                        }}
                      >
                        ✓
                      </Box>
                      <Typography sx={{ fontSize: 13, lineHeight: 1.6, color: 'rgba(255,255,255,0.9)' }}>
                        {item}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            </Box>
            <Box
              sx={{
                p: { xs: 2, sm: 3, md: 4 },
                pt: { xs: 3.5, sm: 4.5 },
                bgcolor: '#fff',
              }}
            >
              <Box sx={{ pr: 4, pb: 2.5 }}>
                <Typography variant="h6" sx={{ fontWeight: 800, fontSize: { xs: 20, md: 23 }, color: '#172033', borderLeft: '5px solid #fbbf24', pl: 1.5, lineHeight: 1.2 }}>
                  Request a Consultation
                </Typography>
                <Typography variant="body2" sx={{ color: '#64748b', mt: 0.5, fontSize: 14.5 }}>
                  Select your service and tell us where you need support.
                </Typography>
              </Box>

              {loadError && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {loadError}
                </Alert>
              )}

              <Box
                component="form"
                id="lead-generation-form"
                onSubmit={handleSubmit}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                  columnGap: { xs: 1.5, sm: 2 },
                  rowGap: 2.25,
                  mt: 2.5,
                  '& .MuiOutlinedInput-root': { borderRadius: 2, minHeight: 40, color: '#152255', '& fieldset': { borderColor: '#cbd9e9' } },
                  '& .MuiOutlinedInput-input:not(textarea)': { py: 1 },
                  '& .MuiInputLabel-root': { color: '#455582' },
                }}
              >
                <FormControl fullWidth size="small" error={!!errors.categoryId}>
                  <InputLabel shrink id="lead-category-label">Select Services Category</InputLabel>
                  <Select
                    startAdornment={<InputAdornment position="start"><WorkOutline sx={{ color: '#334981', fontSize: 20 }} /></InputAdornment>}
                    labelId="lead-category-label"
                    label="Select Services Category"
                    value={formData.categoryId}
                    MenuProps={serviceMenuProps}
                    onChange={handleChange('categoryId')}
                    disabled={categoryLoading}
                  >
                    {categories.map((category) => (
                      <MenuItem key={category.id} value={category.id}>
                        {category.name}
                      </MenuItem>
                    ))}
                  </Select>
                  {errors.categoryId && (
                    <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.75 }}>
                      {errors.categoryId}
                    </Typography>
                  )}
                </FormControl>

                <FormControl fullWidth size="small" error={!!errors.serviceId}>
                  <InputLabel shrink id="lead-service-label">Select Service</InputLabel>
                  <Select
                    startAdornment={<InputAdornment position="start"><SettingsOutlined sx={{ color: '#334981', fontSize: 20 }} /></InputAdornment>}
                    labelId="lead-service-label"
                    label="Select Service"
                    value={formData.serviceId}
                    MenuProps={serviceMenuProps}
                    onChange={handleChange('serviceId')}
                    disabled={!formData.categoryId || categoryLoading || serviceLoading || services.length === 0}
                  >
                    {services.map((service) => (
                      <MenuItem key={service.id} value={service.id}>
                        {service.name}
                      </MenuItem>
                    ))}
                  </Select>
                  {errors.serviceId && (
                    <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.75 }}>
                      {errors.serviceId}
                    </Typography>
                  )}
                  {formData.categoryId && serviceLoading && (
                    <Typography variant="caption" sx={{ mt: 0.5, ml: 1.75, color: '#64748b' }}>
                      Loading services...
                    </Typography>
                  )}
                  {formData.categoryId && !serviceLoading && services.length === 0 && (
                    <Typography variant="caption" sx={{ mt: 0.5, ml: 1.75, color: '#64748b' }}>
                      No services found for this category.
                    </Typography>
                  )}
                </FormControl>

                <TextField fullWidth size="small" label="First Name" slotProps={{ inputLabel: { shrink: true }, input: { startAdornment: <InputAdornment position="start"><PersonOutline sx={{ color: '#334981', fontSize: 20 }} /></InputAdornment> } }} value={formData.firstName} onChange={handleChange('firstName')} error={!!errors.firstName} helperText={errors.firstName} />
                <TextField fullWidth size="small" label="Last Name" slotProps={{ inputLabel: { shrink: true }, input: { startAdornment: <InputAdornment position="start"><PersonOutline sx={{ color: '#334981', fontSize: 20 }} /></InputAdornment> } }} value={formData.lastName} onChange={handleChange('lastName')} error={!!errors.lastName} helperText={errors.lastName} />
                <TextField fullWidth size="small" label="Email" slotProps={{ inputLabel: { shrink: true }, input: { startAdornment: <InputAdornment position="start"><EmailOutlined sx={{ color: '#334981', fontSize: 20 }} /></InputAdornment> } }} value={formData.email} onChange={handleChange('email')} error={!!errors.email} helperText={errors.email} />
                <TextField fullWidth size="small" label="Phone" slotProps={{ inputLabel: { shrink: true }, input: { startAdornment: <InputAdornment position="start"><PhoneOutlined sx={{ color: '#334981', fontSize: 20 }} /></InputAdornment> } }} value={formData.phone} onChange={handleChange('phone')} error={!!errors.phone} helperText={errors.phone} />
                <QuoteLocationFields open={open} values={formData} errors={errors} onChange={(field, value) => {
                  setFormData((current) => ({ ...current, [field]: value, ...(field === 'country' && value !== current.country ? { state: '', city: '' } : {}), ...(field === 'state' && value !== current.state ? { city: '' } : {}) }));
                  setErrors((current) => ({ ...current, [field]: '' }));
                }} />
                <TextField
                  fullWidth
                  size="small"
                  label="Message (Optional)"
                  multiline
                  minRows={2}
                  slotProps={{ inputLabel: { shrink: true }, input: { startAdornment: <InputAdornment position="start"><ChatBubbleOutline sx={{ color: '#334981', fontSize: 20 }} /></InputAdornment> } }}
                  value={formData.message}
                  onChange={handleChange('message')}
                  error={!!errors.message}
                  helperText={errors.message}
                />
                <Box sx={{ gridColumn: { xs: '1', sm: '1 / -1' }, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, columnGap: { xs: 1.5, sm: 2 }, rowGap: 2.25 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <CaptchaImage code={captchaCode} />
                    <Button type="button" aria-label="Refresh verification code" onClick={() => { setCaptchaCode(generateCaptcha()); setCaptchaInput(''); setErrors((current) => ({ ...current, captcha: '' })); }} sx={{ minWidth: 40, height: 40, color: '#1f2a77' }}><Refresh /></Button>
                  </Box>
                  <TextField fullWidth size="small" label="Enter verification code" value={captchaInput} onChange={(event) => { setCaptchaInput(event.target.value); setErrors((current) => ({ ...current, captcha: '' })); }} error={!!errors.captcha} helperText={errors.captcha} slotProps={{ htmlInput: { maxLength: 6, autoComplete: 'off' } }} />
                </Box>
                <Box sx={{ gridColumn: { xs: '1', sm: '1 / -1' } }}><FormControlLabel control={<Checkbox checked={formData.termsAccepted} onChange={(event) => { setFormData((current) => ({ ...current, termsAccepted: event.target.checked })); setErrors((current) => ({ ...current, termsAccepted: '' })); }} />} label={<>I accept the terms and <Link href="/privacy-policy" target="_blank" className="text-blue-700 underline">privacy policy</Link>.</>} />{errors.termsAccepted && <Typography color="error" variant="caption">{errors.termsAccepted}</Typography>}</Box>
              </Box>

              <Box sx={{ mt: 2.25, pt: 1.75, display: 'flex' }}>
                <Button
                  type="submit"
                  form="lead-generation-form"
                  variant="contained"
                  fullWidth
                  disabled={submitLoading || categoryLoading || serviceLoading || !isRequiredFormComplete}
                  startIcon={submitLoading ? <CircularProgress size={16} color="inherit" /> : <SendIcon />}
                  endIcon={<ChevronRight />}
                  sx={{ minHeight: 48, borderRadius: 2, background: 'linear-gradient(100deg, #087cf2, #1039aa)', '&:hover': { background: 'linear-gradient(100deg, #066ee0, #0b2e8d)' }, '&.Mui-disabled': { background: '#e2e8f0', color: '#64748b' }, textTransform: 'none', fontWeight: 700, fontSize: 15 }}
                >
                  {submitLoading ? 'Submitting...' : 'Submit Enquiry'}
                </Button>
              </Box>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>
    </>
  );
}
