import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputAdornment, ListItemIcon, ListItemText, Menu, MenuItem, Paper, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditIcon from '@mui/icons-material/Edit';
import BlockIcon from '@mui/icons-material/Block';
import SearchIcon from '@mui/icons-material/Search';
import Swal from 'sweetalert2';
import MainApi from '@/util/MainApi';
import { extractPacks, priceLabel } from '@/components/credits/CreditPacks';

const endpoint = '/super-admin/credit-packs';
const getId = (pack) => pack?.id ?? pack?.creditPackId ?? pack?.credit_pack_id ?? pack?._id;
const getError = (error) => error?.response?.data?.message || error.message || 'Unable to complete the request.';
const unwrapPack = (payload) => {
    const data = payload?.data ?? payload;
    return data?.creditPack ?? data?.pack ?? data;
};

export default function AdminCreditPacks() {
    const [packs, setPacks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [anchor, setAnchor] = useState(null);
    const [selected, setSelected] = useState(null);
    const [details, setDetails] = useState(null);
    const [detailOpen, setDetailOpen] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState('');
    const [busy, setBusy] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [editLoading, setEditLoading] = useState(false);
    const [editReady, setEditReady] = useState(false);
    const [editError, setEditError] = useState('');
    const [editForm, setEditForm] = useState({ priceInPaise: '', isActive: true });

    const load = useCallback(async () => {
        setLoading(true); setError('');
        try { const response = await MainApi.get(endpoint); setPacks(extractPacks(response.data)); }
        catch (err) { setError(getError(err)); }
        finally { setLoading(false); }
    }, []);
    useEffect(() => { queueMicrotask(load); }, [load]);

    const openDetails = async (pack) => {
        setAnchor(null); setDetails(null); setDetailError(''); setDetailOpen(true); setDetailLoading(true);
        try { const response = await MainApi.get(`${endpoint}/${encodeURIComponent(getId(pack))}`); setDetails(unwrapPack(response.data)); }
        catch (err) { setDetailError(getError(err)); }
        finally { setDetailLoading(false); }
    };
    const deactivate = async (pack) => {
        setAnchor(null);
        const result = await Swal.fire({ icon: 'warning', title: 'Deactivate credit pack?', text: pack.name || 'This credit pack will be deactivated.', showCancelButton: true, confirmButtonText: 'Deactivate', confirmButtonColor: '#dc2626' });
        if (!result.isConfirmed) return;
        setBusy(true);
        try { await MainApi.delete(`${endpoint}/${encodeURIComponent(getId(pack))}`); await load(); await Swal.fire({ icon: 'success', title: 'Credit pack deactivated', confirmButtonColor: '#2563eb' }); }
        catch (err) { await Swal.fire({ icon: 'error', title: 'Unable to deactivate credit pack', text: getError(err) }); }
        finally { setBusy(false); }
    };
    const openEdit = async (pack) => {
        setAnchor(null); setSelected(pack); setEditError(''); setEditReady(false); setEditLoading(true); setEditOpen(true);
        try {
            const response = await MainApi.get(`${endpoint}/${encodeURIComponent(getId(pack))}`);
            const current = unwrapPack(response.data);
            setEditForm({ priceInPaise: String(current?.priceInPaise ?? current?.price_in_paise ?? ''), isActive: current?.isActive ?? current?.is_active ?? true });
            setEditReady(true);
        } catch (err) { setEditError(getError(err)); }
        finally { setEditLoading(false); }
    };
    const saveEdit = async (event) => {
        event.preventDefault();
        const price = Number(editForm.priceInPaise);
        if (!/^\d+$/.test(editForm.priceInPaise) || !Number.isSafeInteger(price)) {
            setEditError('Enter a valid non-negative whole number of paise.'); return;
        }
        setBusy(true); setEditError('');
        try {
            await MainApi.patch(`${endpoint}/${encodeURIComponent(getId(selected))}`, { priceInPaise: price, isActive: editForm.isActive });
            setEditOpen(false); await load();
            await Swal.fire({ icon: 'success', title: 'Credit pack updated', confirmButtonColor: '#2563eb' });
        } catch (err) { setEditError(getError(err)); }
        finally { setBusy(false); }
    };
    const filtered = packs.filter((pack) => `${pack.name || ''} ${pack.description || ''}`.toLowerCase().includes(search.toLowerCase()));
    const visible = filtered.slice(page * rowsPerPage, (page + 1) * rowsPerPage);
    return <Paper elevation={0} sx={{ height: 'calc(100dvh - 104px)', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', p: { xs: 1, md: 1.5 }, border: '1px solid #e6eaf0', borderRadius: 2, boxShadow: '0 2px 8px rgba(31, 45, 61, 0.06)' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, pb: 1, mb: 1, borderBottom: '1px solid #e2e7ed' }}><Typography sx={{ color: '#172b4d', fontSize: 18, fontWeight: 600 }}>Credit Pack List</Typography></Box>
        {error && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={load}>Retry</Button>}>{error}</Alert>}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}><TextField placeholder="Search packs..." size="small" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} sx={{ width: { xs: '100%', sm: 280 }, '& .MuiOutlinedInput-root': { bgcolor: '#fff', borderRadius: 2 } }} slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }, htmlInput: { 'aria-label': 'Search packs' } }} /></Box>
        <TableContainer tabIndex={0} role="region" aria-label="Credit packs table" sx={{ flex: 1, minHeight: 0, overflow: 'auto', border: '1px solid #e6eaf0', borderRadius: '4px', '&:focus-visible': { outline: '2px solid #1976d2' } }}><Table stickyHeader size="small" aria-label="Credit packs" sx={{ minWidth: 800, tableLayout: 'fixed', '& .MuiTableCell-root': { px: 1.25, py: 1, fontSize: 13 }, '& .MuiTableHead-root .MuiTableCell-root': { py: 1.15 }, '& .MuiTableBody-root .MuiTableRow-root': { height: 48 } }}><TableHead><TableRow>{[{ label: 'Name', width: '18%' }, { label: 'Description', width: '25%' }, { label: 'Credits', width: '12%' }, { label: 'Price', width: '13%' }, { label: 'Order', width: '10%' }, { label: 'Status', width: '14%' }, { label: 'Actions', width: '8%' }].map(({ label, width }) => <TableCell key={label} align={label === 'Actions' ? 'right' : 'left'} sx={{ width, color: '#344054', bgcolor: '#f5f8fb', fontWeight: 700, borderBottom: '1px solid #dfe5ec', whiteSpace: 'nowrap' }}>{label}</TableCell>)}</TableRow></TableHead><TableBody>
            {loading ? <TableRow><TableCell colSpan={7} align="center"><CircularProgress size={24} /></TableCell></TableRow> : visible.length ? visible.map((pack, index) => <TableRow hover key={getId(pack) || index}><TableCell>{pack.name || '—'}</TableCell><TableCell>{pack.description || '—'}</TableCell><TableCell>{pack.credits ?? '—'}</TableCell><TableCell>{priceLabel(pack)}</TableCell><TableCell>{pack.displayOrder ?? pack.display_order ?? '—'}</TableCell><TableCell>{(pack.isActive ?? pack.is_active) == null ? '—' : <Chip size="small" label={(pack.isActive ?? pack.is_active) ? 'Active' : 'Inactive'} color={(pack.isActive ?? pack.is_active) ? 'success' : 'default'} />}</TableCell><TableCell align="right"><IconButton size="small" sx={{ width: 28, height: 28 }} aria-label={`Actions for ${pack.name || 'credit pack'}`} disabled={!getId(pack) || busy} onClick={(event) => { setSelected(pack); setAnchor(event.currentTarget); }}><MoreVertIcon /></IconButton></TableCell></TableRow>) : <TableRow><TableCell colSpan={7} align="center">{error ? 'Unable to load credit packs.' : 'No credit packs found.'}</TableCell></TableRow>}
        </TableBody></Table></TableContainer>
        <TablePagination component="div" count={filtered.length} page={Math.min(page, Math.max(0, Math.ceil(filtered.length / rowsPerPage) - 1))} onPageChange={(_, next) => setPage(next)} rowsPerPage={rowsPerPage} onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0); }} rowsPerPageOptions={[10, 25, 50]} />
        <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} disableScrollLock anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }} slotProps={{ paper: { sx: { '& .MuiMenuItem-root': { minHeight: 34 }, '& .MuiListItemText-primary': { fontSize: 13 }, '& .MuiListItemIcon-root': { minWidth: 32 } } } }}><MenuItem onClick={() => openDetails(selected)}><ListItemIcon><VisibilityIcon color="primary" fontSize="small" /></ListItemIcon><ListItemText>View details</ListItemText></MenuItem><MenuItem onClick={() => openEdit(selected)}><ListItemIcon><EditIcon color="primary" fontSize="small" /></ListItemIcon><ListItemText>Edit</ListItemText></MenuItem><MenuItem disabled={selected?.isActive === false || selected?.is_active === false} onClick={() => deactivate(selected)}><ListItemIcon><BlockIcon color="error" fontSize="small" /></ListItemIcon><ListItemText>Deactivate</ListItemText></MenuItem></Menu>
        <Dialog open={editOpen} onClose={() => !busy && setEditOpen(false)} fullWidth maxWidth="xs"><Box component="form" onSubmit={saveEdit}><DialogTitle>Edit Credit Pack</DialogTitle><DialogContent dividers>{editLoading ? <CircularProgress size={24} /> : <>{editError && <Alert severity="error" sx={{ mb: 2 }}>{editError}</Alert>}{editReady && <><TextField label="Price in paise" type="number" value={editForm.priceInPaise} onChange={(event) => setEditForm((current) => ({ ...current, priceInPaise: event.target.value }))} slotProps={{ htmlInput: { min: 0, step: 1 } }} required fullWidth /><FormControlLabel sx={{ mt: 1 }} control={<Switch checked={editForm.isActive} onChange={(event) => setEditForm((current) => ({ ...current, isActive: event.target.checked }))} />} label="Active" /></>}</>}</DialogContent><DialogActions><Button onClick={() => setEditOpen(false)} disabled={busy}>Cancel</Button><Button type="submit" variant="contained" disabled={busy || editLoading || !editReady}>{busy ? 'Saving...' : 'Save'}</Button></DialogActions></Box></Dialog>
        <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} fullWidth maxWidth="sm"><DialogTitle>Credit Pack Details</DialogTitle><DialogContent dividers>{detailLoading ? <CircularProgress size={24} /> : detailError ? <Alert severity="error">{detailError}</Alert> : details && <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>{[['Name', details.name], ['Description', details.description], ['Credits', details.credits], ['Price', priceLabel(details)], ['Currency', details.currency], ['Display order', details.displayOrder ?? details.display_order], ['Status', (details.isActive ?? details.is_active) == null ? '—' : (details.isActive ?? details.is_active) ? 'Active' : 'Inactive']].map(([label, value]) => <Box key={label}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{value ?? '—'}</Typography></Box>)}</Box>}</DialogContent><DialogActions><Button onClick={() => setDetailOpen(false)}>Close</Button></DialogActions></Dialog>
    </Paper>;
}
