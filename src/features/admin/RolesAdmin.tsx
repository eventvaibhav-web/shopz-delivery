'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardActions, CardContent, Checkbox, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControlLabel, Stack, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import LockOutlined from '@mui/icons-material/LockOutlined';
import { api } from '@/lib/client-api';
import { PERMISSION_GROUPS, PERMISSION_LABELS } from '@/lib/permissions';
import type { RoleRow } from '@/lib/types';

export default function RolesAdmin() {
  const [roles, setRoles] = useState<RoleRow[] | null>(null);
  const [editing, setEditing] = useState<RoleRow | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRoles((await api<{ roles: RoleRow[] }>('/api/admin/roles')).roles);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(role: RoleRow) {
    if (!window.confirm(`Delete the role "${role.name}"?`)) return;
    try {
      await api(`/api/admin/roles/${role.id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 2 }}>
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="h5">Roles & permissions</Typography>
          <Typography variant="body2" color="text.secondary">Decide what each type of user can see and do</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing('new')}>New role</Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}

      {!roles ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
          {roles.map((role) => (
            <Card key={role.id}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Typography variant="h6" sx={{ flexGrow: 1 }}>{role.name}</Typography>
                  {role.isSystem && <Chip size="small" icon={<LockOutlined />} label="Full access" />}
                </Stack>
                {role.description && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{role.description}</Typography>}
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  {role.userCount} user{role.userCount === 1 ? '' : 's'}, {role.permissions.length} permissions
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1.5 }}>
                  {role.permissions.map((p) => <Chip key={p} size="small" variant="outlined" label={PERMISSION_LABELS[p] ?? p} />)}
                </Stack>
              </CardContent>
              {!role.isSystem && (
                <CardActions sx={{ px: 2, pb: 2 }}>
                  <Button onClick={() => setEditing(role)}>Edit</Button>
                  <Button color="error" onClick={() => remove(role)} disabled={role.userCount > 0}>Delete</Button>
                </CardActions>
              )}
            </Card>
          ))}
        </Box>
      )}

      {editing && (
        <RoleDialog
          role={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </Box>
  );
}

function RoleDialog({ role, onClose, onSaved }: { role: RoleRow | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [perms, setPerms] = useState<Set<string>>(new Set(role?.permissions ?? []));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(key: string) {
    setPerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const body = JSON.stringify({ name, description: description || null, permissions: Array.from(perms) });
      if (role) await api(`/api/admin/roles/${role.id}`, { method: 'PATCH', body });
      else await api('/api/admin/roles', { method: 'POST', body });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{role ? `Edit ${role.name}` : 'New role'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Role name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Senior driver" />
          <TextField label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          {PERMISSION_GROUPS.map((group) => (
            <Box key={group.label}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>{group.label}</Typography>
              {group.items.map((item) => (
                <FormControlLabel
                  key={item.key}
                  sx={{ display: 'flex', alignItems: 'flex-start', mb: 0.5 }}
                  control={<Checkbox checked={perms.has(item.key)} onChange={() => toggle(item.key)} sx={{ pt: 0.5 }} />}
                  label={
                    <Box>
                      <Typography variant="body2" fontWeight={500}>{item.label}</Typography>
                      <Typography variant="caption" color="text.secondary">{item.description}</Typography>
                    </Box>
                  }
                />
              ))}
            </Box>
          ))}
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