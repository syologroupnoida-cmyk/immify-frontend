import { useEffect, useMemo, useState } from 'react';
import { Autocomplete, InputAdornment, TextField } from '@mui/material';
import { Public, LocationOnOutlined, LocationCityOutlined } from '@mui/icons-material';

const GEO_API = 'https://countriesnow.space/api/v0.1/countries';

async function getGeoData(path, payload, signal) {
  const response = await fetch(`${GEO_API}${path}`, { ...(payload ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) } : {}), signal });
  if (!response.ok) throw new Error('Location lookup failed');
  const result = await response.json();
  if (result.error) throw new Error(result.msg || 'Location lookup failed');
  return result.data;
}

function LocationField({ label, value, options, loading, error, icon: Icon, onChange }) {
  return <Autocomplete
    freeSolo autoHighlight options={options} inputValue={value} loading={loading}
    filterOptions={(available, state) => available.filter((option) => option.toLowerCase().includes(state.inputValue.trim().toLowerCase())).slice(0, 12)}
    onInputChange={(_, next, reason) => { if (reason === 'input' || reason === 'clear') onChange(next); }}
    onChange={(_, next) => onChange(next || '')}
    renderInput={(params) => <TextField {...params} label={label} size="small" fullWidth error={!!error} helperText={error} slotProps={{ ...params.slotProps, inputLabel: { ...params.slotProps?.inputLabel, shrink: true }, input: { ...params.slotProps?.input, startAdornment: <InputAdornment position="start"><Icon sx={{ color: '#334981', fontSize: 20 }} /></InputAdornment> } }} />}
  />;
}

export default function QuoteLocationFields({ open, values, errors, onChange }) {
  const [countries, setCountries] = useState([]);
  const [stateResult, setStateResult] = useState({ country: '', values: [] });
  const [cityResult, setCityResult] = useState({ country: '', state: '', values: [] });
  const [loading, setLoading] = useState({ country: false, state: false, city: false });
  const selectedCountry = useMemo(() => countries.find((item) => item.toLowerCase() === values.country.trim().toLowerCase()), [countries, values.country]);
  const states = useMemo(() => stateResult.country === selectedCountry ? stateResult.values : [], [stateResult, selectedCountry]);
  const selectedState = useMemo(() => states.find((item) => item.toLowerCase() === values.state.trim().toLowerCase()), [states, values.state]);

  const cities = cityResult.country === selectedCountry && cityResult.state === selectedState ? cityResult.values : [];

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) setLoading((current) => ({ ...current, country: true })); });
    getGeoData('/iso', null, controller.signal).then((data) => { if (!controller.signal.aborted) setCountries(Array.isArray(data) ? data.map((item) => item.name).filter(Boolean) : []); }).catch(() => {}).finally(() => { if (!controller.signal.aborted) setLoading((current) => ({ ...current, country: false })); });
    return () => controller.abort();
  }, [open]);
  useEffect(() => {
    if (!open || !selectedCountry) return undefined;
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) setLoading((current) => ({ ...current, state: true })); });
    getGeoData('/states', { country: selectedCountry }, controller.signal).then((data) => { if (!controller.signal.aborted) setStateResult({ country: selectedCountry, values: (data?.states || []).map((item) => item.name).filter(Boolean) }); }).catch(() => { if (!controller.signal.aborted) setStateResult({ country: selectedCountry, values: [] }); }).finally(() => { if (!controller.signal.aborted) setLoading((current) => ({ ...current, state: false })); });
    return () => controller.abort();
  }, [open, selectedCountry]);
  useEffect(() => {
    if (!open || !selectedCountry || !selectedState) return undefined;
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) setLoading((current) => ({ ...current, city: true })); });
    getGeoData('/state/cities', { country: selectedCountry, state: selectedState }, controller.signal).then((data) => { if (!controller.signal.aborted) setCityResult({ country: selectedCountry, state: selectedState, values: Array.isArray(data) ? data.filter(Boolean) : [] }); }).catch(() => { if (!controller.signal.aborted) setCityResult({ country: selectedCountry, state: selectedState, values: [] }); }).finally(() => { if (!controller.signal.aborted) setLoading((current) => ({ ...current, city: false })); });
    return () => controller.abort();
  }, [open, selectedCountry, selectedState]);

  return <>
    <LocationField label="Country" icon={Public} value={values.country} options={countries} loading={loading.country} error={errors.country} onChange={(value) => onChange('country', value)} />
    <LocationField label="State" icon={LocationOnOutlined} value={values.state} options={selectedCountry ? states : []} loading={loading.state && !!selectedCountry} error={errors.state} onChange={(value) => onChange('state', value)} />
    <LocationField label="City" icon={LocationCityOutlined} value={values.city} options={selectedCountry && selectedState ? cities : []} loading={loading.city && !!selectedState} error={errors.city} onChange={(value) => onChange('city', value)} />
  </>;
}
