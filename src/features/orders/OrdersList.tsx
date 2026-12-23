'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Alert, Box, Button, Card, CardActionArea, Chip, CircularProgress, IconButton, InputAdornment,
  Stack, Tab, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import { api } from '@/lib/client-api';
import { useCan } from '@/components/UserProvider';
import { PERMISSIONS } from '@/lib/permissions';
import { STATUS_META } from '@/lib/delivery-status';
import { formatDate } from '@/lib/format';
import type { OrderDTO } from '@/lib/types';

type TabKey = 'mine' | 'open' | 'all' | 'completed';

export default function OrdersList() {
  const can = useCan();
  const viewAll = can(PERMISSIONS.ORDERS_VIEW_ALL);
  const tabs: { key: TabKey; label: string }[] = viewAll
    ? [
        { key: 'open', label: 'Open orders' },
        { key: 'mine', label: 'Assigned to me' },
        { key: 'completed', label: 'Completed' },
        { key: 'all', label: 'All orders' },
      ]
    : [
        { key: 'mine', label: 'To deliver' },
        { key: 'completed', label: 'Completed' },
      ];

  const [tab, setTab] = useState<TabKey>(tabs[0].key);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (after?: string | null) => {
      const params = new URLSearchParams({ tab });
      if (query) params.set('q', query);
      if (after) params.set('after', after);
      if (after) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const data = await api<{ orders: OrderDTO[]; nextCursor: string | null }>(`/api/orders?${params}`);
        setOrders((prev) => (after ? [...prev, ...data.orders] : data.orders));
        setCursor(data.nextCursor);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [tab, query],
  );

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <Typography variant="h5" sx={{ flexGrow: 1 }}>Orders</Typography>
        <Tooltip title="Refresh">
          <IconButton onClick={() => load()}><RefreshIcon /></IconButton>
        </Tooltip>
      </Stack>

      <Box component="form" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); }} sx={{ mb: 2 }}>
        <TextField
          fullWidth
          placeholder="Search by order number or customer name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment>,
              sx: { borderRadius: 28, bgcolor: '#fff' },
            },
          }}
        />
      </Box>

      <Tabs
        value={tab}
        onChange={(_, v: TabKey) => setTab(v)}
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        {tabs.map((t) => <Tab key={t.key} value={t.key} label={t.label} />)}
      </Tabs>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : orders.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8, color: 'text.secondary' }}>
          <InboxOutlined sx={{ fontSize: 56, mb: 1 }} />
          <Typography>No orders here</Typography>
        </Box>
      ) : (
        <Stack spacing={1.5}>
          {orders.map((o) => <OrderCard key={o.id} order={o} />)}
        </Stack>
      )}

      {cursor && !loading && (
        <Box sx={{ textAlign: 'center', mt: 2 }}>
          <Button variant="outlined" onClick={() => load(cursor)} disabled={loadingMore}>
            {loadingMore ? 'Loading...' : 'Load more'}
          </Button>
        </Box>
      )}
    </Box>
  );
}

function OrderCard({ order }: { order: OrderDTO }) {
  const meta = STATUS_META[order.delivery.status];
  return (
    <Card>
      <CardActionArea component={Link} href={`/orders/${order.id}`} sx={{ p: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" fontWeight={600}>{order.name}</Typography>
            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: 'text.secondary', mt: 0.5 }}>
              <PersonOutline fontSize="small" />
              <Typography variant="body2" noWrap>{order.customerName}</Typography>
            </Stack>
            {order.city && (
              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: 'text.secondary', mt: 0.25 }}>
                <PlaceOutlined fontSize="small" />
                <Typography variant="body2" noWrap>{order.city}</Typography>
              </Stack>
            )}
          </Box>
          <Stack alignItems="flex-end" spacing={0.75} sx={{ flexShrink: 0 }}>
            <Chip size="small" label={meta.label} color={meta.color} variant={meta.color === 'default' ? 'outlined' : 'filled'} />
            {order.isCOD && order.amountDue && order.amountDueNumber > 0 && (
              <Chip size="small" variant="outlined" color="warning" label={`COD ${order.amountDue}`} />
            )}
            {order.cancelled && <Chip size="small" color="error" label="Cancelled" />}
          </Stack>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          {formatDate(order.createdAt)}
          {order.delivery.assignedTo ? ` - ${order.delivery.assignedTo.name}` : ''}
        </Typography>
      </CardActionArea>
    </Card>
  );
}