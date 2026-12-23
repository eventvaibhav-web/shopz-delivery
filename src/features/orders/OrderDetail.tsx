'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Alert, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress, IconButton, List, ListItem,
  ListItemAvatar, ListItemText, MenuItem, Snackbar, Stack, TextField, Typography,
} from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import CallOutlined from '@mui/icons-material/CallOutlined';
import WhatsApp from '@mui/icons-material/WhatsApp';
import NavigationOutlined from '@mui/icons-material/NavigationOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import { api } from '@/lib/client-api';
import { useCan } from '@/components/UserProvider';
import { PERMISSIONS } from '@/lib/permissions';
import { NEXT_STEP, NEXT_STEP_LABEL, STATUS_META, type DeliveryStatusKey } from '@/lib/delivery-status';
import { formatDate, humanize } from '@/lib/format';
import type { OrderDTO, OrderEventDTO } from '@/lib/types';
import StatusDialog from './StatusDialog';

type Detail = { order: OrderDTO; events: OrderEventDTO[] };
type Driver = { id: string; name: string; role: string };

export default function OrderDetail({ id }: { id: string }) {
  const can = useCan();
  const canAssign = can(PERMISSIONS.ORDERS_ASSIGN);
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [dialogStatus, setDialogStatus] = useState<DeliveryStatusKey | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await api<Detail>(`/api/orders/${id}`));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!canAssign) return;
    api<{ drivers: Driver[] }>('/api/drivers').then((d) => setDrivers(d.drivers)).catch(() => {});
  }, [canAssign]);

  async function assign(userId: string) {
    setAssigning(true);
    try {
      await api(`/api/orders/${id}/assign`, { method: 'POST', body: JSON.stringify({ userId: userId || null }) });
      setToast(userId ? 'Order assigned' : 'Order unassigned');
      await load();
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setAssigning(false);
    }
  }

  if (error) {
    return <Alert severity="error" action={<Button color="inherit" onClick={load}>Retry</Button>}>{error}</Alert>;
  }
  if (!data) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;
  }

  const { order, events } = data;
  const status = order.delivery.status;
  const meta = STATUS_META[status];
  const next = NEXT_STEP[status];
  const canUpdate = can(PERMISSIONS.ORDERS_UPDATE_STATUS) && !order.cancelled;
  const whatsappNumber = order.phone?.replace(/[^\d]/g, '');
  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <IconButton component={Link} href="/orders" aria-label="Back"><ArrowBack /></IconButton>
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="h5">{order.name}</Typography>
          <Typography variant="body2" color="text.secondary">{formatDate(order.createdAt)}</Typography>
        </Box>
        <Chip label={meta.label} color={meta.color} />
      </Stack>

      {order.cancelled && (
        <Alert severity="error" sx={{ mb: 2 }}>This order was cancelled in Shopify. Do not deliver it.</Alert>
      )}

      {canUpdate && next && (
        <Button fullWidth size="large" variant="contained" sx={{ mb: 2, py: 1.5 }} onClick={() => setDialogStatus(next)}>
          {NEXT_STEP_LABEL[next]}
        </Button>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.4fr 1fr' }, gap: 2, alignItems: 'start' }}>
        <Stack spacing={2}>
          <Section title="Customer">
            <Typography variant="h6">{order.customerName}</Typography>
            {order.phone ? (
              <>
                <Typography color="text.secondary" sx={{ mb: 1.5 }}>{order.phone}</Typography>
                <Stack direction="row" spacing={1}>
                  <Button variant="contained" startIcon={<CallOutlined />} href={`tel:${order.phone}`}>Call</Button>
                  {whatsappNumber && (
                    <Button variant="outlined" color="success" startIcon={<WhatsApp />} href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener">
                      WhatsApp
                    </Button>
                  )}
                </Stack>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                {can(PERMISSIONS.ORDERS_VIEW_PHONE) ? 'No phone number on this order' : 'Phone number is hidden for your role'}
              </Typography>
            )}
          </Section>

          <Section title="Delivery address">
            {order.address ? (
              <>
                {order.address.lines.map((line, i) => <Typography key={i}>{line}</Typography>)}
                {order.address.mapsUrl && (
                  <Button sx={{ mt: 1.5 }} variant="contained" startIcon={<NavigationOutlined />} href={order.address.mapsUrl} target="_blank" rel="noopener">
                    Navigate
                  </Button>
                )}
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                {can(PERMISSIONS.ORDERS_VIEW_ADDRESS) ? 'No shipping address on this order' : 'Address is hidden for your role'}
              </Typography>
            )}
          </Section>

          <Section title={`Items (${itemCount})`}>
            <List disablePadding>
              {order.items.map((item) => (
                <ListItem
                  key={item.id}
                  disableGutters
                  secondaryAction={item.price ? <Typography variant="body2">{item.price}</Typography> : undefined}
                >
                  <ListItemAvatar>
                    <Avatar variant="rounded" src={item.image ?? undefined} sx={{ bgcolor: '#f1f3f4', color: 'text.secondary' }}>
                      <Inventory2Outlined />
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={`${item.quantity} x ${item.title}`}
                    secondary={[item.variant, item.sku ? `SKU ${item.sku}` : null].filter(Boolean).join(' - ') || undefined}
                  />
                </ListItem>
              ))}
            </List>
          </Section>

          {order.note && (
            <Section title="Order note">
              <Typography sx={{ whiteSpace: 'pre-wrap' }}>{order.note}</Typography>
            </Section>
          )}
        </Stack>

        <Stack spacing={2}>
          <Section
            title="Delivery"
            action={canUpdate ? <Button size="small" onClick={() => setDialogStatus(status)}>Update</Button> : undefined}
          >
            <Row label="Status" value={<Chip size="small" label={meta.label} color={meta.color} />} />
            {canAssign ? (
              <TextField
                select
                fullWidth
                label="Assigned to"
                value={order.delivery.assignedTo?.id ?? ''}
                onChange={(e) => assign(e.target.value)}
                disabled={assigning}
                sx={{ mt: 1.5 }}
              >
                <MenuItem value=""><em>Not assigned</em></MenuItem>
                {drivers.map((d) => <MenuItem key={d.id} value={d.id}>{d.name} ({d.role})</MenuItem>)}
              </TextField>
            ) : (
              <Row label="Assigned to" value={order.delivery.assignedTo?.name ?? '-'} />
            )}
            {order.delivery.codCollected != null && (
              <Row label="Cash collected" value={`${order.currency} ${order.delivery.codCollected.toFixed(2)}`} />
            )}
            {order.delivery.deliveredAt && <Row label="Delivered at" value={formatDate(order.delivery.deliveredAt)} />}
            {order.delivery.note && <Row label="Delivery note" value={order.delivery.note} />}
          </Section>

          <Section title="Payment">
            <Row label="Method" value={order.paymentMethod} />
            <Row label="Payment status" value={humanize(order.financialStatus)} />
            {order.total && <Row label="Order total" value={order.total} />}
            {order.isCOD && order.amountDue && (
              <Alert severity={order.amountDueNumber > 0 ? 'warning' : 'success'} sx={{ mt: 1.5 }}>
                {order.amountDueNumber > 0 ? <>Collect <b>{order.amountDue}</b> in cash</> : 'Fully paid. Nothing to collect.'}
              </Alert>
            )}
          </Section>

          <Section title="Activity">
            {events.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No activity yet</Typography>
            ) : (
              <Stack spacing={1.5}>
                {events.map((ev) => (
                  <Box key={ev.id} sx={{ borderLeft: '2px solid', borderColor: 'divider', pl: 1.5 }}>
                    <Typography variant="body2">{ev.message}</Typography>
                    <Typography variant="caption" color="text.secondary">{ev.by} - {formatDate(ev.at)}</Typography>
                  </Box>
                ))}
              </Stack>
            )}
          </Section>
        </Stack>
      </Box>

      {dialogStatus && (
        <StatusDialog
          open
          order={order}
          initialStatus={dialogStatus}
          onClose={() => setDialogStatus(null)}
          onSaved={(message) => {
            setDialogStatus(null);
            setToast(message ?? 'Status updated');
            load();
          }}
        />
      )}

      <Snackbar
        open={!!toast}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Box>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
            {title}
          </Typography>
          {action}
        </Stack>
        {children}
      </CardContent>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} sx={{ py: 0.5 }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Box sx={{ textAlign: 'right', typography: 'body2', fontWeight: 500 }}>{value}</Box>
    </Stack>
  );
}