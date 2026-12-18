import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { io } from 'socket.io-client';
import { Badge, Box, Button, CircularProgress, IconButton, Menu, Stack, Typography } from '@mui/material';
import NotificationsOutlined from '@mui/icons-material/NotificationsOutlined';
import Close from '@mui/icons-material/Close';
import MainApi from '@/util/MainApi';

const PAGE_SIZE = 20;
const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'https://api.immifyglobal.com';

function mergeItems(current, incoming) {
    const byId = new Map(current.map((item) => [item.id, item]));
    incoming.filter((item) => item?.id).forEach((item) => byId.set(item.id, item));
    return [...byId.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function destination(notification, role) {
    const path = notification.actionUrl;
    if (!path || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null;
    if (/^\/admin\/vendor-kyc\//.test(path)) return '/agent/agent-list';
    if (path === '/vendor/kyc') return role === 'partner' ? '/dashboard/partner' : '/dashboard/agent';
    if (/^\/vendor\/leads\/purchased\//.test(path)) return null;
    if (/^\/vendor\/payments\//.test(path)) return role === 'agent' ? '/agent/wallet' : null;
    return path;
}

export default function NotificationBell() {
    const router = useRouter();
    const [token, setToken] = useState('');
    const [anchor, setAnchor] = useState(null);
    const [items, setItems] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [total, setTotal] = useState(0);
    const [offset, setOffset] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const generation = useRef(0);
    const known = useRef(new Set());
    const requestVersion = useRef(0);

    useEffect(() => {
        const sync = () => setToken(localStorage.getItem('isAuthenticated') === 'true' ? localStorage.getItem('accessToken') || '' : '');
        sync();
        window.addEventListener('tripz-auth-change', sync);
        window.addEventListener('storage', sync);
        return () => { window.removeEventListener('tripz-auth-change', sync); window.removeEventListener('storage', sync); };
    }, []);

    const load = useCallback(async (skip = 0) => {
        const session = generation.current;
        const version = ++requestVersion.current;
        setLoading(true);
        setError('');
        try {
            const response = await MainApi.get('/notifications', { params: { take: PAGE_SIZE, skip } });
            if (generation.current !== session || requestVersion.current !== version) return;
            const data = response.data?.data || {};
            const incoming = Array.isArray(data.items) ? data.items : [];
            incoming.forEach((item) => known.current.add(item.id));
            setItems((current) => skip ? mergeItems(current, incoming) : mergeItems([], incoming));
            setUnreadCount(Number(data.unreadCount) || 0);
            setTotal(Number(data.total) || 0);
            setOffset(skip + incoming.length);
        } catch (err) {
            if (generation.current === session) setError(err.message || 'Could not load notifications.');
        } finally {
            if (generation.current === session && requestVersion.current === version) setLoading(false);
        }
    }, []);

    useEffect(() => {
        generation.current += 1;
        const session = generation.current;
        known.current = new Set();
        queueMicrotask(() => {
            if (generation.current !== session) return;
            setItems([]); setUnreadCount(0); setTotal(0); setOffset(0); setError('');
        });
        if (!token) return undefined;
        const socket = io(socketUrl, { autoConnect: false, auth: { token } });
        socket.on('notification:new', (item) => {
            if (!item?.id || generation.current !== session) return;
            const isNew = !known.current.has(item.id);
            known.current.add(item.id);
            setItems((current) => mergeItems(current, [item]));
            if (isNew && !item.readAt) setUnreadCount((count) => count + 1);
            // Refresh from the database to reconcile events that race with a list request.
            load();
        });
        socket.on('connect', () => load());
        socket.on('connect_error', () => setError('Live updates are unavailable. You can still refresh notifications.'));
        socket.connect();
        queueMicrotask(() => { if (generation.current === session) load(); });
        return () => { generation.current += 1; socket.removeAllListeners(); socket.disconnect(); };
    }, [token, load]);

    const act = async (operation, update) => {
        try { setError(''); await operation(); update?.(); await load(); }
        catch (err) { setError(err.message || 'Could not update notifications.'); }
    };
    const openItem = async (item) => {
        if (!item.readAt) {
            try { await MainApi.patch(`/notifications/${encodeURIComponent(item.id)}/read`); }
            catch (err) { setError(err.message || 'Could not mark notification as read.'); return; }
            setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry));
            setUnreadCount((count) => Math.max(0, count - 1));
            load();
        }
        const path = destination(item, localStorage.getItem('userRole'));
        if (path) { setAnchor(null); router.push(path); }
    };

    return <>
        <IconButton disabled={!token} aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} aria-haspopup="true" aria-expanded={Boolean(anchor)} onClick={(event) => { setAnchor(event.currentTarget); load(); }} sx={{ color: '#666' }}><Badge badgeContent={unreadCount} color="error"><NotificationsOutlined /></Badge></IconButton>
        <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} disableScrollLock anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }} transformOrigin={{ horizontal: 'right', vertical: 'top' }} slotProps={{ paper: { sx: { mt: 1, width: 380, maxWidth: 'calc(100vw - 24px)', maxHeight: '75vh', borderRadius: 2 } } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pl: 2, pr: 1, pb: 1 }}>
                <Typography fontWeight={700} sx={{ flex: 1 }}>Notifications</Typography>
                <Button size="small" disabled={!unreadCount} onClick={() => act(() => MainApi.patch('/notifications/read-all'), () => { setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() }))); setUnreadCount(0); })} sx={{ minWidth: 0, px: 0.75, fontSize: 12, textTransform: 'none', whiteSpace: 'nowrap' }}>Mark all read</Button>
            </Box>
            {error && <Typography role="alert" color="error" variant="caption" sx={{ display: 'block', px: 2, pb: 1 }}>{error} <Button size="small" onClick={() => load()}>Retry</Button></Typography>}
            {!items.length && !loading && <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>No notifications yet.</Typography>}
            {items.map((item) => <Stack key={item.id} direction="row" alignItems="flex-start" sx={{ borderTop: '1px solid', borderColor: 'divider', bgcolor: item.readAt ? 'transparent' : '#f0f5ff' }}><Box component="button" type="button" onClick={() => openItem(item)} sx={{ flex: 1, minWidth: 0, p: 2, textAlign: 'left', cursor: 'pointer', border: 0, background: 'transparent' }}><Typography variant="body2" fontWeight={item.readAt ? 500 : 700}>{item.title}</Typography><Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>{item.message}</Typography><Typography variant="caption" color="text.secondary">{item.createdAt && !Number.isNaN(new Date(item.createdAt).getTime()) ? new Date(item.createdAt).toLocaleString() : ''}</Typography></Box><IconButton aria-label={`Remove ${item.title || 'notification'}`} size="small" sx={{ mt: 1.25, mr: 1, width: 30, height: 30, borderRadius: '50%', '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.1)' } }} onClick={() => act(() => MainApi.delete(`/notifications/${encodeURIComponent(item.id)}`), () => { known.current.delete(item.id); setItems((current) => current.filter((entry) => entry.id !== item.id)); })}><Close sx={{ fontSize: 17 }} /></IconButton></Stack>)}
            <Stack alignItems="center" sx={{ p: 1 }}>{loading ? <CircularProgress size={20} /> : offset < total && <Button size="small" onClick={() => load(offset)}>Load more</Button>}</Stack>
        </Menu>
    </>;
}
