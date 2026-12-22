import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, ListItemIcon, ListItemText, Menu, MenuItem, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import ReplayIcon from '@mui/icons-material/Replay';
import SearchIcon from '@mui/icons-material/Search';
import MainApi from '@/util/MainApi';
import Swal from 'sweetalert2';
import { loadRazorpay, openRazorpay } from '@/components/credits/WalletCreditPacks';

const endpoint = '/payments/orders';
const getId = (order) => order?.paymentOrderId ?? order?.payment_order_id ?? order?.id ?? order?._id;
const isPendingPayment = (order) => ['PENDING', 'PENDING_PAYMENT', 'PAYMENT_PENDING'].includes(String(order?.status ?? order?.paymentStatus ?? order?.payment_status ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_'));
const errorMessage = (error) => error?.response?.data?.message || error.message || 'Unable to load payment orders.';
const getOrder = (payload) => { const data = payload?.data ?? payload; return data?.paymentOrder ?? data?.order ?? data; };
const getOrders = (payload) => { const data = payload?.data ?? payload; const rows = Array.isArray(data) ? data : data?.orders ?? data?.paymentOrders ?? data?.items ?? data?.results ?? data?.data; return Array.isArray(rows) ? rows : []; };
const formatAmount = (order) => { const value = order?.totalInPaise ?? order?.total_in_paise ?? order?.amountInPaise ?? order?.amount_in_paise; if (value == null || !Number.isFinite(Number(value))) return '—'; try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: order?.currency || 'INR' }).format(Number(value) / 100); } catch { return `${order?.currency || 'INR'} ${(Number(value) / 100).toFixed(2)}`; } };
const formatDate = (value) => { const date = new Date(value); return value && !Number.isNaN(date.getTime()) ? date.toLocaleString('en-IN') : '—'; };

export default function PaymentOrders() {
    const [orders, setOrders] = useState([]);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [menuAnchor, setMenuAnchor] = useState(null);
    const [selected, setSelected] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [open, setOpen] = useState(false);
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState('');
    const [retryingId, setRetryingId] = useState(null);
    const retryInProgress = useRef(false);
    const load = useCallback(async () => {
        setLoading(true); setError('');
        try { const { data } = await MainApi.get(endpoint); if (data?.success === false) throw new Error(data.message); setOrders(getOrders(data)); }
        catch (err) { setError(errorMessage(err)); }
        finally { setLoading(false); }
    }, []);
    useEffect(() => { queueMicrotask(load); }, [load]);
    const showDetails = async (order) => {
        setOpen(true); setDetail(null); setDetailError(''); setDetailLoading(true);
        try { const { data } = await MainApi.get(`${endpoint}/${encodeURIComponent(getId(order))}`); if (data?.success === false) throw new Error(data.message); setDetail(getOrder(data)); }
        catch (err) { setDetailError(errorMessage(err)); }
        finally { setDetailLoading(false); }
    };
    const retryPayment = async (order) => {
        const id = getId(order);
        if (!id || retryInProgress.current) return;
        retryInProgress.current = true; setRetryingId(id);
        try {
            await loadRazorpay();
            const { data: response } = await MainApi.post(`${endpoint}/${encodeURIComponent(id)}/retry`, {});
            if (response?.success === false) throw new Error(response.message || 'Unable to retry payment.');
            const data = response?.data ?? response;
            let verificationPayload;
            if (data?.paymentRequired !== false) {
                const payment = data?.checkout;
                if (String(payment?.provider || '').toUpperCase() !== 'RAZORPAY' || !payment?.publicKey || !payment?.providerOrderId || !payment?.currency || !Number.isSafeInteger(payment?.amountInPaise) || payment.amountInPaise <= 0) throw new Error('The retry response did not contain valid Razorpay payment details.');
                const result = await openRazorpay(payment, order.description || 'Credit pack');
                if (!result?.razorpay_payment_id || !result?.razorpay_signature) throw new Error('Razorpay did not return payment verification details.');
                verificationPayload = { providerPaymentId: result.razorpay_payment_id, signature: result.razorpay_signature };
            }
            const returnedId = data?.paymentOrderId ?? data?.payment_order_id ?? data?.order?.id ?? data?.paymentOrder?.id ?? id;
            const verification = await MainApi.post(`${endpoint}/${encodeURIComponent(returnedId)}/verify`, verificationPayload);
            if (verification.data?.success === false) throw new Error(verification.data.message || 'Payment verification was not successful.');
            window.dispatchEvent(new Event('wallet-balance-changed'));
            await load();
            await Swal.fire({ icon: 'success', title: 'Payment completed', text: verification.data?.message || 'Your payment was verified.', confirmButtonColor: '#3446f1' });
        } catch (err) {
            await Swal.fire({ icon: 'error', title: 'Unable to complete payment', text: errorMessage(err), confirmButtonColor: '#3446f1' });
            await load();
        } finally { retryInProgress.current = false; setRetryingId(null); }
    };
    const filtered = orders.filter((order) => [getId(order), order.description, order.creditPack?.name, order.status, order.paymentStatus].some((value) => String(value ?? '').toLowerCase().includes(search.trim().toLowerCase())));
    const activePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / rowsPerPage) - 1));
    const visible = filtered.slice(activePage * rowsPerPage, (activePage + 1) * rowsPerPage);
    const fields = [['Order ID', getId(detail)], ['Status', detail?.status ?? detail?.paymentStatus], ['Amount', formatAmount(detail)], ['Currency', detail?.currency], ['Description', detail?.description], ['Created', formatDate(detail?.createdAt ?? detail?.created_at)]];
    return <Paper elevation={0} sx={{ height: 'calc(100dvh - 104px)', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', p: { xs: 1, md: 1.5 }, border: '1px solid #e6eaf0', borderRadius: 2, boxShadow: '0 2px 8px rgba(31,45,61,0.06)' }}>
        <Typography sx={{ color: '#172b4d', fontSize: { xs: 16, md: 18 }, fontWeight: 600, pb: 1, mb: 1, borderBottom: '1px solid #e2e7ed' }}>Payment Orders</Typography>
        {error && <Alert severity="error" sx={{ mb: 1 }} action={<Button color="inherit" size="small" onClick={load}>Retry</Button>}>{error}</Alert>}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}><TextField placeholder="Search orders..." size="small" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} sx={{ width: { xs: '100%', sm: 280 }, '& .MuiOutlinedInput-root': { bgcolor: '#fff', borderRadius: 2 } }} slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }, htmlInput: { 'aria-label': 'Search loaded payment orders' } }} /></Box>
        <TableContainer tabIndex={0} role="region" aria-label="Payment orders table" sx={{ flex: 1, minHeight: 0, overflow: 'auto', border: '1px solid #e6eaf0', borderRadius: 1 }}><Table stickyHeader size="small" sx={{ minWidth: 800, tableLayout: 'fixed', '& .MuiTableHead-root .MuiTableCell-root': { py: 1.15 }, '& .MuiTableCell-root': { px: 1.25, py: 1, fontSize: 13 }, '& .MuiTableBody-root .MuiTableRow-root': { height: 48 } }}><TableHead><TableRow>{[{ label: 'Order ID', width: '22%' }, { label: 'Description', width: '23%' }, { label: 'Amount', width: '14%' }, { label: 'Status', width: '14%' }, { label: 'Created', width: '19%' }, { label: 'Actions', width: '8%' }].map(({ label, width }) => <TableCell key={label} align={label === 'Actions' ? 'right' : 'left'} sx={{ width, color: '#344054', bgcolor: '#f5f8fb', fontWeight: 700, borderBottom: '1px solid #dfe5ec', whiteSpace: 'nowrap' }}>{label}</TableCell>)}</TableRow></TableHead><TableBody>
            {loading ? <TableRow><TableCell colSpan={6} align="center"><CircularProgress size={24} /></TableCell></TableRow> : visible.length ? visible.map((order, index) => <TableRow hover key={getId(order) ?? index}><TableCell sx={{ overflowWrap: 'anywhere' }}>{getId(order) ?? '—'}</TableCell><TableCell>{order.description || order.creditPack?.name || '—'}</TableCell><TableCell>{formatAmount(order)}</TableCell><TableCell><Chip size="small" label={String(order.status ?? order.paymentStatus ?? 'Unknown').replace(/_/g, ' ')} variant="outlined" /></TableCell><TableCell>{formatDate(order.createdAt ?? order.created_at)}</TableCell><TableCell align="right"><IconButton size="small" sx={{ width: 28, height: 28 }} aria-label={`Actions for order ${getId(order) || ""}`} disabled={!getId(order)} onClick={(event) => { setSelected(order); setMenuAnchor(event.currentTarget); }}><MoreVertIcon /></IconButton></TableCell></TableRow>) : <TableRow><TableCell colSpan={6} align="center">{error ? 'Unable to load payment orders.' : search ? 'No matching payment orders found.' : 'No payment orders found.'}</TableCell></TableRow>}
        </TableBody></Table></TableContainer>
        <TablePagination component="div" count={filtered.length} page={activePage} onPageChange={(_, next) => setPage(next)} rowsPerPage={rowsPerPage} onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0); }} rowsPerPageOptions={[10, 20, 50, 100]} slotProps={{ select: { variant: 'outlined', size: 'small', sx: { minWidth: 68, height: 32, borderRadius: 1 } }, toolbar: { sx: { minHeight: 44, px: 1 } } }} sx={{ flexShrink: 0, borderTop: '1px solid #eef1f4', '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': { my: 0 } }} />
        <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)} disableScrollLock anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }} slotProps={{ paper: { sx: { '& .MuiMenuItem-root': { minHeight: 34 }, '& .MuiListItemText-primary': { fontSize: 13 }, '& .MuiListItemIcon-root': { minWidth: 32 } } } }}>
            <MenuItem onClick={() => { setMenuAnchor(null); showDetails(selected); }}><ListItemIcon><VisibilityIcon color="primary" fontSize="small" /></ListItemIcon><ListItemText>View details</ListItemText></MenuItem>
            <MenuItem disabled={retryingId !== null || !isPendingPayment(selected)} onClick={() => { setMenuAnchor(null); retryPayment(selected); }}><ListItemIcon><ReplayIcon color="primary" fontSize="small" /></ListItemIcon><ListItemText>Retry payment</ListItemText></MenuItem>
        </Menu>
        <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm"><DialogTitle>Payment Order Details</DialogTitle><DialogContent dividers>{detailLoading ? <CircularProgress size={24} /> : detailError ? <Alert severity="error">{detailError}</Alert> : detail && <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>{fields.map(([label, value]) => <Box key={label}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{value ?? '—'}</Typography></Box>)}</Box>}</DialogContent><DialogActions><Button onClick={() => setOpen(false)}>Close</Button></DialogActions></Dialog>
    </Paper>;
}
