'use client';
import { createTheme } from '@mui/material/styles';

// Google / Material look: Google blue, light grey background, rounded cards, pill buttons
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#1a73e8' },
    secondary: { main: '#5f6368' },
    success: { main: '#188038' },
    error: { main: '#d93025' },
    warning: { main: '#e37400' },
    info: { main: '#1a73e8' },
    background: { default: '#f8f9fa', paper: '#ffffff' },
    text: { primary: '#202124', secondary: '#5f6368' },
    divider: '#dadce0',
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: 'var(--font-roboto), Roboto, Arial, sans-serif',
    button: { textTransform: 'none', fontWeight: 500 },
    h5: { fontWeight: 500 },
    h6: { fontWeight: 500 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 20, paddingInline: 20 } },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: { root: { borderRadius: 16, borderColor: '#dadce0' } },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'inherit' },
      styleOverrides: { root: { backgroundColor: '#ffffff', borderBottom: '1px solid #dadce0' } },
    },
    MuiTextField: { defaultProps: { size: 'small' } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 24 } } },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: 24 } } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500 } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
  },
});

export default theme;