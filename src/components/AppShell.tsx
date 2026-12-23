'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AppBar, Avatar, Box, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText,
  Menu, MenuItem, Toolbar, Typography, useMediaQuery, useTheme,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutline';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import Logout from '@mui/icons-material/Logout';
import { UserProvider, type ClientUser } from './UserProvider';
import { PERMISSIONS, type Permission } from '@/lib/permissions';

const DRAWER_WIDTH = 256;

// To add a new page to the menu: add one line here
const NAV: { href: string; label: string; icon: React.ReactNode; permission?: Permission }[] = [
  { href: '/orders', label: 'Orders', icon: <LocalShippingOutlined /> },
  { href: '/admin/users', label: 'Users', icon: <PeopleOutline />, permission: PERMISSIONS.USERS_MANAGE },
  { href: '/admin/roles', label: 'Roles & permissions', icon: <AdminPanelSettingsOutlined />, permission: PERMISSIONS.ROLES_MANAGE },
];

export default function AppShell({ user, children }: { user: ClientUser; children: React.ReactNode }) {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  const items = NAV.filter((n) => !n.permission || user.permissions.includes(n.permission));
  const current = items.find((i) => pathname.startsWith(i.href));

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }

  const navList = (
    <List sx={{ px: 1.5 }}>
      {items.map((item) => {
        const active = pathname.startsWith(item.href);
        return (
          <ListItemButton
            key={item.href}
            component={Link}
            href={item.href}
            selected={active}
            onClick={() => setMobileOpen(false)}
            sx={{
              mb: 0.5,
              '&.Mui-selected': { bgcolor: '#e8f0fe', color: 'primary.main', '& .MuiListItemIcon-root': { color: 'primary.main' } },
            }}
          >
            <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </ListItemButton>
        );
      })}
    </List>
  );

  return (
    <UserProvider user={user}>
      <Box sx={{ display: 'flex', minHeight: '100vh' }}>
        <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
          <Toolbar>
            {!isDesktop && (
              <IconButton edge="start" onClick={() => setMobileOpen(true)} sx={{ mr: 1 }} aria-label="Open menu">
                <MenuIcon />
              </IconButton>
            )}
            <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 500 }}>
              {isDesktop ? 'Shopz Delivery' : current?.label ?? 'Shopz Delivery'}
            </Typography>
            <IconButton onClick={(e) => setMenuAnchor(e.currentTarget)} aria-label="Account">
              <Avatar sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontSize: 15 }}>
                {user.name.charAt(0).toUpperCase()}
              </Avatar>
            </IconButton>
            <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}>
              <Box sx={{ px: 2, py: 1 }}>
                <Typography fontWeight={500}>{user.name}</Typography>
                <Typography variant="body2" color="text.secondary">{user.roleName}</Typography>
              </Box>
              <Divider />
              <MenuItem onClick={logout}>
                <Logout fontSize="small" sx={{ mr: 1.5 }} /> Sign out
              </MenuItem>
            </Menu>
          </Toolbar>
        </AppBar>

        {isDesktop ? (
          <Drawer
            variant="permanent"
            sx={{
              width: DRAWER_WIDTH,
              flexShrink: 0,
              '& .MuiDrawer-paper': { width: DRAWER_WIDTH, border: 'none', bgcolor: 'background.default' },
            }}
          >
            <Toolbar />
            <Box sx={{ pt: 1 }}>{navList}</Box>
          </Drawer>
        ) : (
          <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} sx={{ '& .MuiDrawer-paper': { width: DRAWER_WIDTH } }}>
            <Toolbar>
              <Typography variant="h6" color="primary" sx={{ fontWeight: 600 }}>Shopz Delivery</Typography>
            </Toolbar>
            {navList}
          </Drawer>
        )}

        <Box component="main" sx={{ flexGrow: 1, minWidth: 0 }}>
          <Toolbar />
          <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100, mx: 'auto' }}>{children}</Box>
        </Box>
      </Box>
    </UserProvider>
  );
}