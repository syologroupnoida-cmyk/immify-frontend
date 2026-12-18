import { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, ListItemIcon, ListItemText, Menu, MenuItem, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import VisibilityIcon from '@mui/icons-material/Visibility';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import SearchIcon from '@mui/icons-material/Search';
import Swal from 'sweetalert2';
import MainApi from '@/util/MainApi';

const endpoint = '/admin/contact-enquiries';
const actions = {
  IN_PROGRESS: { label: 'Mark In Progress', note: 'Customer contact is in progress.' },
  RESOLVED: { label: 'Mark Resolved', note: 'Customer contacted and enquiry resolved.' },
};

function unwrap(payload) {
  let value = payload;
  while (value && !Array.isArray(value) && typeof value === 'object' && value.data && typeof value.data === 'object') value = value.data;
  return value;
}

function listFrom(payload) {
  const data = unwrap(payload);
  if (Array.isArray(data)) return data;
  return data?.items || data?.enquiries || data?.contactEnquiries || data?.results || data?.rows || [];
}

function detailFrom(payload) {
  const data = unwrap(payload);
  return data?.enquiry || data?.contactEnquiry || data || {};
}

function totalFrom(payload) {
  let value = payload;
  while (value && typeof value === 'object' && !Array.isArray(value)) {
    const total = value.total ?? value.totalCount ?? value.totalElements ?? value.pagination?.total ?? value.meta?.total;
    if (total !== null && total !== undefined && Number.isFinite(Number(total)) && Number(total) >= 0) return Number(total);
    value = value.data;
  }
  return -1;
}

function errorMessage(error) {
  const message = error?.response?.data?.message || error?.message;
  return typeof message === 'string' ? message : 'The request failed. Please try again.';
}

function displayDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('en-IN');
}

export default function ContactEnquiryList() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(-1);
  const [refresh, setRefresh] = useState(0);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [menu, setMenu] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [details, setDetails] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [action, setAction] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    MainApi.get(endpoint, { params: { take: rowsPerPage, skip: page * rowsPerPage }, suppressAuthRedirect: true })
      .then(({ data }) => {
        if (!active) return;
        if (data?.success === false) throw new Error(data.message || 'Unable to load enquiries.');
        const list = listFrom(data);
        if (!Array.isArray(list)) throw new Error('Unexpected enquiry list response.');
        setRows(list); setTotal(totalFrom(data)); setError('');
      }).catch((err) => { if (active) { setRows([]); setTotal(-1); setError(errorMessage(err)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, rowsPerPage, refresh]);

  const idOf = (item) => item?.id ?? item?._id ?? item?.contactEnquiryId;
  const openDetails = async (item) => {
    setMenu(null); setSelected(item); setDetails(null); setDetailError(''); setDetailOpen(true); setDetailLoading(true);
    try {
      const { data } = await MainApi.get(`${endpoint}/${encodeURIComponent(idOf(item))}`, { suppressAuthRedirect: true });
      if (data?.success === false) throw new Error(data.message || 'Unable to load enquiry details.');
      setDetails(detailFrom(data));
    } catch (err) { setDetailError(errorMessage(err)); }
    finally { setDetailLoading(false); }
  };

  const openAction = (item, status) => {
    setMenu(null); setSelected(item); setAction(status); setNote(actions[status].note); setActionError('');
  };
  const saveAction = async () => {
    if (saving || !selected || !action) return;
    if (!note.trim()) { setActionError('Please enter an admin note.'); return; }
    setSaving(true); setActionError('');
    try {
      const { data } = await MainApi.patch(`${endpoint}/${encodeURIComponent(idOf(selected))}`, { status: action, adminNote: note.trim() }, { suppressAuthRedirect: true });
      if (data?.success === false) throw new Error(data.message || 'Unable to update enquiry.');
      const title = action === 'IN_PROGRESS' ? 'Marked In Progress' : 'Marked Resolved';
      setAction(''); setLoading(true); setRefresh((value) => value + 1);
      await Swal.fire({ icon: 'success', title, text: action === 'IN_PROGRESS' ? 'The enquiry is now in progress.' : 'The enquiry has been resolved.', confirmButtonColor: '#1f2a77' });
    } catch (err) { setActionError(errorMessage(err)); }
    finally { setSaving(false); }
  };

  const fields = [
    ['Name', details?.name ?? details?.fullName], ['Email', details?.email], ['Phone', details?.phone ?? details?.mobileNumber],
    ['Status', details?.status], ['Message', details?.message], ['Admin note', details?.adminNote],
    ['Created', details?.createdAt ? displayDate(details.createdAt) : null], ['Updated', details?.updatedAt ? displayDate(details.updatedAt) : null],
  ];
  const searchValue = search.trim().toLowerCase();
  const filteredRows = rows.filter((item) => {
    return !searchValue || [item.name, item.fullName, item.email, item.phone, item.mobileNumber, item.message].some((value) => String(value || '').toLowerCase().includes(searchValue));
  });

  return <Box sx={{ width: '100%', height: 'calc(100dvh - 104px)', minHeight: 0, m: 0, overflow: 'hidden' }}>
    <Paper elevation={0} sx={{ width: '100%', height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', p: { xs: 1, md: 1.5 }, borderRadius: 2, border: '1px solid #e6eaf0', boxShadow: '0 2px 8px rgba(31, 45, 61, 0.06)' }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, pb: 1, mb: 1, borderBottom: '1px solid #e2e7ed' }}><Typography sx={{ color: '#172b4d', fontSize: { xs: 16, md: 18 }, fontWeight: 600 }}>Contact List</Typography><Typography variant="body2" color="text.secondary">Total enquiries: {loading ? 'Loading...' : total >= 0 ? total : rows.length < rowsPerPage && !error ? page * rowsPerPage + rows.length : 'Unavailable'}</Typography></Box>
    {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
    <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
      <TextField placeholder="Search this page..." aria-label="Search enquiries on this page" size="small" value={search} onChange={(event) => setSearch(event.target.value)} sx={{ width: { xs: '100%', sm: 280 }, '& .MuiOutlinedInput-root': { bgcolor: '#fff', borderRadius: 2 } }} slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }} />
    </Box>
    <TableContainer tabIndex={0} role="region" aria-label="Contact enquiries table" sx={{ flex: 1, minHeight: 0, overflow: 'auto', border: '1px solid #e6eaf0', borderRadius: '4px', '&:focus-visible': { outline: '2px solid #1976d2' } }}>
      <Table stickyHeader size="small" aria-label="Contact enquiries" sx={{ minWidth: 800, tableLayout: 'fixed', '& .MuiTableCell-root': { px: 1.25, py: 1, fontSize: 13 }, '& .MuiTableHead-root .MuiTableCell-root': { py: 1.15 }, '& .MuiTableBody-root .MuiTableRow-root': { height: 48 } }}>
        <TableHead><TableRow>{[{ label: 'S.No.', width: '7%' }, { label: 'Name', width: '19%' }, { label: 'Email', width: '25%' }, { label: 'Phone', width: '15%' }, { label: 'Status', width: '13%' }, { label: 'Date', width: '13%' }, { label: 'Actions', width: '8%' }].map(({ label, width }) => <TableCell key={label} align={label === 'Actions' ? 'right' : 'left'} sx={{ width, color: '#344054', bgcolor: '#f5f8fb', fontWeight: 700, borderBottom: '1px solid #dfe5ec', whiteSpace: 'nowrap' }}>{label}</TableCell>)}</TableRow></TableHead>
        <TableBody>
          {loading ? <TableRow><TableCell colSpan={7} align="center"><CircularProgress size={24} /></TableCell></TableRow> : filteredRows.length === 0 ? <TableRow><TableCell colSpan={7} align="center">No enquiries found on this page.</TableCell></TableRow> : filteredRows.map((item, index) => <TableRow key={idOf(item) ?? index} hover>
            <TableCell>{page * rowsPerPage + rows.indexOf(item) + 1}</TableCell><TableCell sx={{ fontWeight: 600, color: '#172b4d', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name || item.fullName || '—'}</TableCell><TableCell sx={{ color: '#5f6f81', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.email || '—'}</TableCell><TableCell sx={{ whiteSpace: 'nowrap' }}>{item.phone || item.mobileNumber || '—'}</TableCell>
            <TableCell><Chip size="small" color={item.status === 'RESOLVED' ? 'success' : item.status === 'IN_PROGRESS' ? 'info' : 'warning'} variant="outlined" label={String(item.status || 'Unknown').replace(/_/g, ' ')} sx={{ height: 24, fontSize: 11, fontWeight: 600 }} /></TableCell><TableCell sx={{ whiteSpace: 'nowrap' }}>{displayDate(item.createdAt)}</TableCell>
            <TableCell align="right"><IconButton size="small" sx={{ width: 28, height: 28 }} aria-label={`Actions for ${item.name || 'enquiry'}`} disabled={!idOf(item)} onClick={(event) => { setSelected(item); setMenu(event.currentTarget); }}><MoreVertIcon /></IconButton></TableCell>
          </TableRow>)}
        </TableBody>
      </Table>
    </TableContainer>
    <TablePagination component="div" rowsPerPageOptions={[10, 20, 50, 100]} count={total} rowsPerPage={rowsPerPage} page={page} onPageChange={(_, nextPage) => { setLoading(true); setPage(nextPage); }} onRowsPerPageChange={(event) => { setLoading(true); setPage(0); setRowsPerPage(Number(event.target.value)); }} labelDisplayedRows={({ from, to, count }) => count === -1 ? `${rows.length ? from : 0}–${page * rowsPerPage + rows.length} of ${rows.length === rowsPerPage ? 'more than ' : ''}${page * rowsPerPage + rows.length}` : `${from}–${to} of ${count}`} slotProps={{ select: { variant: 'outlined', size: 'small', inputProps: { 'aria-label': 'Rows per page' }, MenuProps: { disableScrollLock: true, keepMounted: true, slotProps: { paper: { sx: { mt: 0.5, maxHeight: 240, borderRadius: 1.5 } } } }, sx: { minWidth: 68, height: 32, borderRadius: 1 } }, toolbar: { sx: { minHeight: 44, px: 1 } }, actions: { previousButton: { disabled: loading || page === 0 }, nextButton: { disabled: loading || (total === -1 ? rows.length < rowsPerPage : (page + 1) * rowsPerPage >= total) } } }} sx={{ flexShrink: 0, borderTop: '1px solid #eef1f4', overflow: 'visible', '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': { my: 0 } }} />
    </Paper>
    <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)} disableScrollLock anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }} slotProps={{ paper: { sx: { '& .MuiMenuItem-root': { minHeight: 34 }, '& .MuiListItemText-primary': { fontSize: 13 }, '& .MuiListItemIcon-root': { minWidth: 32 } } } }}><MenuItem onClick={() => openDetails(selected)}><ListItemIcon><VisibilityIcon color="primary" fontSize="small" /></ListItemIcon><ListItemText>View details</ListItemText></MenuItem><MenuItem onClick={() => openAction(selected, 'IN_PROGRESS')}><ListItemIcon><PendingActionsIcon color="info" fontSize="small" /></ListItemIcon><ListItemText>Mark In Progress</ListItemText></MenuItem><MenuItem onClick={() => openAction(selected, 'RESOLVED')}><ListItemIcon><CheckCircleIcon color="success" fontSize="small" /></ListItemIcon><ListItemText>Mark Resolved</ListItemText></MenuItem></Menu>
    <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} fullWidth maxWidth="sm"><DialogTitle>Contact Enquiry Details</DialogTitle><DialogContent dividers>{detailLoading ? <CircularProgress size={24} /> : detailError ? <Alert severity="error">{detailError}</Alert> : <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>{fields.map(([label, value]) => <Box key={label} sx={{ minWidth: 0 }}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{value == null || value === '' ? '—' : String(value)}</Typography></Box>)}</Box>}</DialogContent><DialogActions><Button onClick={() => setDetailOpen(false)}>Close</Button></DialogActions></Dialog>
    <Dialog open={Boolean(action)} onClose={saving ? undefined : () => setAction('')} fullWidth maxWidth="sm"><DialogTitle>{actions[action]?.label}</DialogTitle><DialogContent><Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Add a note for this status update.</Typography><TextField fullWidth label="Admin note" multiline minRows={3} value={note} onChange={(event) => { setNote(event.target.value); setActionError(''); }} error={!!actionError} helperText={actionError} disabled={saving} /></DialogContent><DialogActions><Button onClick={() => setAction('')} disabled={saving}>Cancel</Button><Button variant="contained" onClick={saveAction} disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button></DialogActions></Dialog>
  </Box>;
}
