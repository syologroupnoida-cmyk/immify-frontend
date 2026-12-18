import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import MainApi from '@/util/MainApi';
import { getKycStatus } from '@/util/authRouting';

function formatLabel(key) {
    return String(key).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function collectFields(value, prefix = '') {
    if (value === null || value === undefined || value === '') return [];
    if (Array.isArray(value)) {
        if (!value.length) return [];
        if (value.every((item) => item === null || typeof item !== 'object')) {
            const items = value.filter((item) => item !== null && item !== '').map(String);
            const visible = /^services?$/i.test(prefix) ? items.filter((item) => !/^(?:[a-f\d]{24}|[a-f\d]{8}-[a-f\d-]{27,}|\S+-id)$/i.test(item)) : items;
            return visible.length ? [[prefix, visible.join(', ')]] : [];
        }
        return value.flatMap((item, index) => collectFields(item, `${prefix} ${index + 1}`));
    }
    if (typeof value === 'object') {
        return Object.entries(value).flatMap(([key, item]) => {
            if (/^services?(?:\s|$)/i.test(prefix) && /^(?:_?id|service_?id)$/i.test(key)) return [];
            return collectFields(item, prefix ? `${prefix} · ${formatLabel(key)}` : formatLabel(key));
        });
    }
    const text = typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);
    const isImage = /^https?:\/\//i.test(text) && (/(?:image|photo|logo|document|certificate|profile\s*url)/i.test(prefix) || /\.(?:png|jpe?g|webp|gif|avif)(?:[?#]|$)/i.test(text));
    return [[prefix, text, isImage]];
}

export default function PartnerKycCard({ user }) {
    const [details, setDetails] = useState(null);
    const [open, setOpen] = useState(false);
    const [error, setError] = useState(false);

    useEffect(() => {
        let active = true;
        MainApi.get('/vendor/kyc', { suppressAuthRedirect: true }).then((response) => {
            if (!active) return;
            if (response?.data?.success === false) throw new Error(response.data.message || 'Unable to load KYC details.');
            const data = response?.data?.data || response?.data || {};
            const kyc = data.kyc || data.vendorProfile?.kyc || data;
            setDetails({
                ...kyc,
                kycStatus: data.kycStatus || kyc.kycStatus,
                documents: data.documents || kyc.documents || [],
            });
        }).catch(() => { if (active) setError(true); });
        return () => { active = false; };
    }, []);

    const status = getKycStatus({ kyc: details }) || getKycStatus({}, user) || details?.status || 'Unknown';
    const label = String(status).replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
    const { documents = [], ...kycDetails } = details || {};
    const fields = details ? collectFields(kycDetails) : [];

    return <>
        <Box sx={{ mb: 2, p: { xs: 2, sm: 2.5 }, bgcolor: '#fff', border: '1px solid #e6eaf0', borderRadius: 2, boxShadow: '0 10px 24px rgba(31,45,61,0.06)' }}>
            <Stack direction={{ xs: 'column', md: 'row' }} alignItems={{ xs: 'flex-start', md: 'center' }} justifyContent="space-between" gap={2}>
                <Box><Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}><Typography fontWeight={700} color="#172b4d">KYC verification</Typography><Chip size="small" label={label} color={/approved|verified|complete/i.test(status) ? 'success' : /reject/i.test(status) ? 'error' : 'warning'} /></Box><Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>View your verification details or update your KYC submission.</Typography></Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 1, ml: 'auto' }}><Button size="small" variant="outlined" onClick={() => setOpen(true)} sx={{ minHeight: 26, height: 26, px: 1.25, py: 0, lineHeight: 1, textTransform: 'none' }}>View details</Button><Button size="small" component={Link} href="/kyc?edit=1" variant="contained" sx={{ minHeight: 26, height: 26, px: 1.25, py: 0, lineHeight: 1, bgcolor: '#1f2a77', textTransform: 'none' }}>Re-KYC</Button></Box>
            </Stack>
        </Box>
        <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm"><DialogTitle>KYC details</DialogTitle><DialogContent dividers><Typography variant="body2" sx={{ mb: 2 }}>Status: <strong>{label}</strong></Typography>{error && <Alert severity="warning" sx={{ mb: 2 }}>KYC details could not be loaded. Please try again later.</Alert>}<Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>{fields.map(([name, value, isImage]) => <Box key={name} sx={{ minWidth: 0 }}><Typography variant="caption" color="text.secondary">{name}</Typography>{isImage ? <Box component="img" src={value} alt={name} sx={{ display: 'block', maxWidth: '100%', maxHeight: 180, mt: 0.5, objectFit: 'contain', borderRadius: 1 }} /> : <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{value}</Typography>}</Box>)}</Box>
            {Array.isArray(documents) && documents.length > 0 && <Box sx={{ mt: 3 }}>
                <Typography fontWeight={700} sx={{ mb: 1.5 }}>Documents</Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
                    {documents.map((document, index) => {
                        const type = String(document?.type || 'Document').toUpperCase();
                        const name = type === 'AADHAR' || type === 'AADHAAR' ? 'Aadhaar' : type;
                        return <Box key={document?.id || `${type}-${index}`} sx={{ minWidth: 0, p: 1.5, border: '1px solid #e6eaf0', borderRadius: 1 }}>
                            <Typography fontWeight={600} variant="body2">{name}</Typography>
                            <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>Number: {document?.documentNumber || 'Not provided'}</Typography>
                            {document?.documentUrl ? <Box component="img" src={document.documentUrl} alt={`${name} document`} sx={{ display: 'block', width: 64, height: 48, maxWidth: '100%', mt: 1, objectFit: 'contain', borderRadius: 1 }} /> : <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>No image uploaded</Typography>}
                        </Box>;
                    })}
                </Box>
            </Box>}
            {!error && !details && <Typography variant="body2">Loading details...</Typography>}{!error && details && fields.length === 0 && !documents.length && <Typography variant="body2">No KYC details available.</Typography>}</DialogContent><DialogActions><Button onClick={() => setOpen(false)}>Close</Button></DialogActions></Dialog>
    </>;
}
