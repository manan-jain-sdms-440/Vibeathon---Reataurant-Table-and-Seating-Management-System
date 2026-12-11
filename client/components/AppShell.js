'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import LogoutIcon from '@mui/icons-material/Logout';
import EventNoteIcon from '@mui/icons-material/EventNote';
import TableBarIcon from '@mui/icons-material/TableBar';
import Logo from './Logo';
import { logout } from '@/lib/api';
import { getSessionExpiresAt } from '@/lib/auth';
import { fmtSessionEnd } from '@/lib/time';

const NAV = [
  { label: 'Bookings', href: '/dashboard', Icon: EventNoteIcon },
  { label: 'Tables', href: '/dashboard/tables', Icon: TableBarIcon },
];

/**
 * Left sidebar + main area filling the viewport. With `fullHeight`, main is a
 * flex column that never scrolls (children scroll internally); otherwise main scrolls.
 */
export default function AppShell({ restaurant, children, fullHeight = false }) {
  const pathname = usePathname();
  const [sessionEnds, setSessionEnds] = useState(null);

  useEffect(() => {
    const update = () => {
      const exp = getSessionExpiresAt();
      setSessionEnds(exp ? fmtSessionEnd(exp) : null);
    };
    update();
    const id = setInterval(update, 60000);
    return () => clearInterval(id);
  }, []);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        minHeight: '100dvh',
        height: { md: '100dvh' },
        bgcolor: 'background.default',
      }}
    >
      <Box
        component="aside"
        sx={{
          flex: 'none',
          width: { md: 232 },
          display: 'flex',
          flexDirection: { xs: 'row', md: 'column' },
          flexWrap: { xs: 'wrap', md: 'nowrap' },
          alignItems: { xs: 'center', md: 'stretch' },
          gap: 2,
          p: 2,
          bgcolor: 'background.paper',
          borderRight: { md: 1 },
          borderBottom: { xs: 1, md: 0 },
          borderColor: 'divider',
        }}
      >
        <Box sx={{ px: { md: 1 }, pt: { md: 0.5 } }}>
          <Logo />
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1, fontWeight: 600 }} noWrap>
            {restaurant?.name || 'Your restaurant'}
          </Typography>
        </Box>

        <Box component="nav" aria-label="Main" sx={{ display: 'flex', flexDirection: { xs: 'row', md: 'column' }, gap: 0.5, mt: { md: 1 } }}>
          {NAV.map(({ label, href, Icon }) => {
            const active = pathname === href;
            return (
              <Button
                key={href}
                component={Link}
                href={href}
                startIcon={<Icon />}
                aria-current={active ? 'page' : undefined}
                sx={{
                  justifyContent: 'flex-start',
                  px: 1.5,
                  minHeight: 44,
                  borderRadius: '10px',
                  bgcolor: active ? 'primary.light' : 'transparent',
                  color: active ? 'primary.dark' : 'text.secondary',
                  fontWeight: active ? 700 : 600,
                  '&:hover': { bgcolor: active ? 'primary.light' : 'action.hover' },
                }}
              >
                {label}
              </Button>
            );
          })}
        </Box>

        <Box sx={{ flex: 1 }} />

        <Box sx={{ display: 'flex', flexDirection: { xs: 'row', md: 'column' }, alignItems: { xs: 'center', md: 'stretch' }, gap: 1 }}>
          {sessionEnds && (
            <Typography variant="body2" sx={{ color: 'text.secondary', px: { md: 1 } }}>
              {sessionEnds}
            </Typography>
          )}
          <Button
            variant="outlined"
            color="inherit"
            startIcon={<LogoutIcon />}
            onClick={logout}
            sx={{ justifyContent: 'flex-start', color: 'text.secondary', borderColor: 'divider', borderRadius: '10px' }}
          >
            Logout
          </Button>
        </Box>
      </Box>

      <Box
        component="main"
        sx={{
          flex: 1,
          minWidth: 0,
          minHeight: { md: 0 },
          p: 2,
          overflow: { md: fullHeight ? 'hidden' : 'auto' },
          display: fullHeight ? 'flex' : 'block',
          flexDirection: 'column',
          gap: 2,
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
