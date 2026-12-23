'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, IconButton, MenuItem, Stack, Switch, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { api } from '@/lib/client-api';
import type { RoleRow, UserRow } from '@/lib/types';

export default function UsersAdmin() {
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [editing, setEditing] = useState<UserRow | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [u, r] = await Promise.all([
        api<{ users: UserRow[] }>('/api/admin/users'),
        api<{ roles: RoleRow[] }>('/api/admin/roles'),
      ]);
      setUsers(u.users);
      setRoles(r.roles);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const hideOnMobile = { display: { xs: 'none', sm: 'table-cell' } };

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 2 }}>
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="h5">Users</Typography>
          <Typography variant="body2" color="text.secondary">People who can sign in to the delivery app</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing('new')}>Add user</Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {!users ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : (
        <TableContainer component={Card}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell sx={hideOnMobile}>Username</TableCell>
                <TableCell sx={hideOnMobile}>Phone</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id} hover>
                  <TableCell>{u.name}</TableCell>
                  <TableCell sx={hideOnMobile}>{u.username}</TableCell>
                  <TableCell sx={hideOnMobile}>{u.phone || '-'}</TableCell>
                  <TableCell>{u.role.name}</TableCell>
                  <TableCell>
                    <Chip size="small" variant="outlined" label={u.active ? 'Active' : 'Disabled'} color={u.active ? 'success' : 'default'} />
                  </TableCell>
                  <TableCell align="right">
                    <IconButton onClick={() => setEditing(u)} aria-label="Edit"><EditOutlined /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {editing && (
        <UserDialog
          user={editing === 'new' ? null : editing}
          roles={roles}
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

function UserDialog({ user, roles, onClose, onSaved }: {
  user: UserRow | null;
  roles: RoleRow[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const defaultRole = roles.find((r) => r.name === 'Delivery Person')?.id ?? roles[0]?.id ?? '';
  const [name, setName] = useState(user?.name ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [roleId, setRoleId] = useState(user?.role.id ?? defaultRole);
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(user?.active ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      if (user) {
        await api(`/api/admin/users/${user.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ name, phone: phone || null, roleId, active, ...(password ? { password } : {}) }),
        });
      } else {
        await api('/api/admin/users', {
          method: 'POST',
          body: JSON.stringify({ name, username, phone: phone || null, roleId, password }),
        });
      }
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{user ? 'Edit user' : 'Add user'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Full name" value={name} onChange={(e) => setName(e.target.value)} />
          <TextField
            label="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={!!user}
            helperText={user ? 'Username cannot be changed' : 'They will sign in with this'}
            slotProps={{ htmlInput: { autoCapitalize: 'none' } }}
          />
          <TextField label="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <TextField select label="Role" value={roleId} onChange={(e) => setRoleId(e.target.value)}>
            {roles.map((r) => <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>)}
          </TextField>
          <TextField
            label={user ? 'New password (leave empty to keep current)' : 'Password'}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {user && (
            <FormControlLabel
              control={<Switch checked={active} onChange={(e) => setActive(e.target.checked)} />}
              label={active ? 'Can sign in' : 'Disabled: cannot sign in'}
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