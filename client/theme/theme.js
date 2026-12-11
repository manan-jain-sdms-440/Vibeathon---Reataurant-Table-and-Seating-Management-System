import { createTheme } from '@mui/material/styles';

const fontStack =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif';

const focusRing = '#0f766e';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#0f766e', dark: '#115e59', light: '#ccfbf1', contrastText: '#ffffff' },
    secondary: { main: '#d97706', dark: '#b45309', light: '#fef3c7', contrastText: '#ffffff' },
    success: { main: '#15803d', light: '#dcfce7' },
    warning: { main: '#b45309', light: '#fef3c7', contrastText: '#ffffff' },
    error: { main: '#b91c1c', light: '#fee2e2', contrastText: '#ffffff' },
    background: { default: '#f3f5f7', paper: '#ffffff' },
    text: { primary: '#1f2a37', secondary: '#5b6675' },
    divider: '#e3e8ee',
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: fontStack,
    h1: { fontWeight: 800, letterSpacing: '-0.02em' },
    h2: { fontWeight: 800, letterSpacing: '-0.02em' },
    h3: { fontWeight: 700, letterSpacing: '-0.01em' },
    h4: { fontWeight: 700, letterSpacing: '-0.01em' },
    h5: { fontWeight: 700 },
    h6: { fontWeight: 700 },
    subtitle1: { fontWeight: 700 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiButtonBase: {
      styleOverrides: {
        root: { '&.Mui-focusVisible': { outline: `3px solid ${focusRing}`, outlineOffset: 2 } },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: 40 }, sizeLarge: { padding: '10px 22px', fontSize: '1rem' } },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { border: '1px solid #e3e8ee' } },
    },
    MuiPaper: {
      styleOverrides: { outlined: { borderColor: '#e3e8ee' } },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'inherit' },
      styleOverrides: { root: { backgroundColor: '#ffffff', borderBottom: '1px solid #e3e8ee' } },
    },
    MuiTableCell: {
      styleOverrides: {
        head: { fontWeight: 700, color: '#5b6675', backgroundColor: '#f8fafb' },
        sizeSmall: { padding: '8px 12px' },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600, '&.Mui-focusVisible': { outline: `3px solid ${focusRing}`, outlineOffset: 2 } },
      },
    },
    MuiDialogTitle: {
      styleOverrides: { root: { fontWeight: 700 } },
    },
  },
});

export default theme;
