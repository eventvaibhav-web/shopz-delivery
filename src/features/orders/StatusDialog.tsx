'use client';
import { useState } from 'react';
import {
  Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  InputAdornment, MenuItem, Stack, TextField,
} from '@mui/material';
import { api } from '@/lib/client-api';
import { useCan } from '@/components/UserProvider';
import { PERMISSIONS } from '@/lib/permissions';
import { DELIVERY_STATUSES, STATUS_META, type DeliveryStatusKey } from '@/lib/delivery-status';
import type { OrderDTO } from '@/lib/types';

type Props = {
  open: boolean;
  order: OrderDTO;
  initialStatus: DeliveryStatusKey;
  onClose: () => void;
  onSaved: (message: string | null) => void;
};

export default function StatusDialog({ open, order, initialStatus, onClose, onSaved }: Props) {
  const can = useCan();
  const canFulfill = can(PERMISSIONS.ORDERS_FULFILL_SHOPIFY);
  const [status, setStatus] = useState<DeliveryStatusKey>(initialStatus);
  const [cash, setCash] = useState(order.isCOD && order.amountDueNumber > 0 ? String(order.amountDueNumber) : '');
  const [note, setNote] = useState(order.delivery.note ?? '');
  const [fulfill, setFulfill] = useState(canFulfill && order.fulfillmentStatus !== 'FULFILLED');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const askCash = status === 'DELIVERED' && order.isCOD;
  const needsReason = status === 'FAILED' || status === 'RETURNED';

  async function save() {
    if (needsReason && !note.trim()) {
      setError('Please write the reason');
      return;
    }
    if (askCash && (cash === '' || Number.isNaN(Number(cash)) || Number(cash) < 0)) {
      setError('Enter the cash amount you collected');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await api<{ shopifyMessage: string | null }>(`/api/orders/${order.id}/status`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          codCollected: askCash ? Number(cash) : undefined,
          note: note.trim() || null,
          fulfillInShopify: status === 'DELIVERED' && canFulfill && fulfill,
        }),
      });
      onSaved(res.shopifyMessage);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Update {order.name}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField select label="Delivery status" value={status} onChange={(e) => setStatus(e.target.value as DeliveryStatusKey)}>
            {DELIVERY_STATUSES.map((s) => <MenuItem key={s} value={s}>{STATUS_META[s].label}</MenuItem>)}
          </TextField>

          {askCash && (
            <TextField
              label="Cash collected"
              type="number"
              value={cash}
              onChange={(e) => setCash(e.target.value)}
              slotProps={{
                input: { startAdornment: <InputAdornment position="start">{order.currency}</InputAdornment> },
                htmlInput: { min: 0, step: '0.01', inputMode: 'decimal' },
              }}
            />
          )}

          <TextField
            label={needsReason ? 'Reason (required)' : 'Note (optional)'}
            multiline
            minRows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={needsReason ? 'e.g. Customer not answering, address closed' : ''}
          />

          {status === 'DELIVERED' && canFulfill && (
            <FormControlLabel
              control={<Checkbox checked={fulfill} onChange={(e) => setFulfill(e.target.checked)} />}
              label="Also mark as fulfilled in Shopify"
            />
          )}

          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
      </DialogActions>
    </Dialog>
  );
}