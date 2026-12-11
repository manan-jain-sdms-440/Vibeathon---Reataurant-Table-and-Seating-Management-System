'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import BlockIcon from '@mui/icons-material/Block';
import StorageIcon from '@mui/icons-material/Storage';
import CheckIcon from '@mui/icons-material/Check';
import Logo from '@/components/Logo';
import SignInForm from '@/components/auth/SignInForm';
import RegisterForm from '@/components/auth/RegisterForm';
import RestaurantLoader from '@/components/loader/RestaurantLoader';
import { getAccessToken } from '@/lib/auth';

const LAYERS = [
  {
    title: 'Live availability',
    body: 'Every table’s state for the time and party size you pick.',
    Icon: EventAvailableIcon,
  },
  {
    title: 'Instant conflict check',
    body: 'Overlapping bookings are refused before they are saved.',
    Icon: BlockIcon,
  },
  {
    title: 'Database-level guarantee',
    body: 'If two requests race, the database accepts only one.',
    Icon: StorageIcon,
  },
];

const FEATURES = ['Best-fit table suggestion', 'Live floor view', 'Guest booking link', 'Secure 24-hour sessions'];

const WHITE_2 = 'rgba(255,255,255,0.9)';

/** Top-down floor plan sketch: 6 tables with chair dots. Decorative only. */
function FloorSketch() {
  const chairs = (cx, cy, pts) => pts.map(([dx, dy], i) => <circle key={i} cx={cx + dx} cy={cy + dy} r="6" />);
  return (
    <Box
      component="svg"
      viewBox="0 0 400 300"
      aria-hidden="true"
      sx={{
        display: { xs: 'none', md: 'block' },
        position: 'absolute',
        right: 24,
        bottom: 24,
        width: '55%',
        opacity: 0.1,
        pointerEvents: 'none',
        stroke: '#fff',
        fill: 'none',
        strokeWidth: 3,
      }}
    >
      <circle cx="70" cy="70" r="30" />
      {chairs(70, 70, [[0, -44], [0, 44], [-44, 0], [44, 0]])}
      <circle cx="70" cy="210" r="30" />
      {chairs(70, 210, [[0, -44], [0, 44], [-44, 0], [44, 0]])}
      <rect x="150" y="40" width="70" height="60" rx="10" />
      {chairs(185, 70, [[-50, 0], [50, 0], [0, -44], [0, 44]])}
      <rect x="150" y="180" width="70" height="60" rx="10" />
      {chairs(185, 210, [[-50, 0], [50, 0], [0, -44], [0, 44]])}
      <rect x="280" y="40" width="70" height="60" rx="10" />
      {chairs(315, 70, [[0, -44], [0, 44]])}
      <rect x="270" y="160" width="100" height="110" rx="10" />
      {chairs(320, 215, [[-64, -30], [-64, 30], [64, -30], [64, 30]])}
    </Box>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [tab, setTab] = useState('signin');
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (getAccessToken()) {
      router.replace('/dashboard');
      return;
    }
    setChecking(false);
  }, [router]);

  if (checking) return <RestaurantLoader variant="page" label="Checking your session…" />;

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
        height: { md: '100dvh' },
        minHeight: { xs: '100dvh', md: 0 },
      }}
    >
      {/* Brand panel */}
      <Box
        component="section"
        aria-label="About TableGuard"
        sx={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          overflowY: { md: 'auto' },
          p: { xs: 2, sm: 3, md: 6 },
          color: '#fff',
          background: 'linear-gradient(160deg, #0f766e 0%, #115e59 55%, #134e4a 100%)',
        }}
      >
        <FloorSketch />
        <Box sx={{ my: 'auto', maxWidth: 560, position: 'relative', zIndex: 1 }}>
          <Box sx={{ mb: 4 }}>
            <Logo inverse />
          </Box>
          <Typography
            variant="h4"
            component="h1"
            sx={{ fontSize: { xs: '1.625rem', md: '2rem' }, fontWeight: 800, lineHeight: 1.15, maxWidth: '16ch', mb: 1.5 }}
          >
            Never double-book a table again
          </Typography>
          <Typography sx={{ lineHeight: 1.5, maxWidth: '52ch', color: WHITE_2, mb: 4 }}>
            See every table&rsquo;s availability for any time and party size. Overlapping bookings are refused, whether
            they come by phone, walk-in or online.
          </Typography>

          <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700, mb: 1.5 }}>
            Three layers of protection
          </Typography>
          <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0, mb: 3, display: 'grid', gap: 1.5 }}>
            {LAYERS.map(({ title, body, Icon }) => (
              <Box component="li" key={title} sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: '10px',
                    bgcolor: 'rgba(255,255,255,0.14)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon sx={{ fontSize: 18, color: '#fff' }} />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {title}
                  </Typography>
                  <Typography variant="body2" sx={{ color: WHITE_2, display: { xs: 'none', sm: 'block' } }}>
                    {body}
                  </Typography>
                </Box>
              </Box>
            ))}
          </Box>

          <Box
            component="ul"
            sx={{
              listStyle: 'none',
              p: 0,
              m: 0,
              display: { xs: 'flex', md: 'grid' },
              flexWrap: 'wrap',
              gridTemplateColumns: '1fr 1fr',
              gap: 1,
            }}
          >
            {FEATURES.map((f) => (
              <Box
                component="li"
                key={f}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  minHeight: 40,
                  px: 1.5,
                  borderRadius: '10px',
                  border: '1px solid rgba(255,255,255,0.28)',
                  bgcolor: 'rgba(255,255,255,0.08)',
                }}
              >
                <CheckIcon sx={{ fontSize: 18 }} aria-hidden />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {f}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>

      {/* Auth panel */}
      <Box
        component="main"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          overflowY: { md: 'auto' },
          p: { xs: 2, md: 6 },
          bgcolor: 'background.default',
        }}
      >
        <Card sx={{ width: '100%', maxWidth: 460, mx: 'auto', my: 'auto', boxShadow: 'none', borderRadius: '10px' }}>
          <Tabs
            value={tab}
            onChange={(_e, v) => setTab(v)}
            variant="fullWidth"
            aria-label="Sign in or register"
            sx={{ borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab label="Sign in" value="signin" id="tab-signin" aria-controls="panel-auth" />
            <Tab label="Register" value="register" id="tab-register" aria-controls="panel-auth" />
          </Tabs>
          <CardContent
            id="panel-auth"
            role="tabpanel"
            aria-labelledby={tab === 'signin' ? 'tab-signin' : 'tab-register'}
            sx={{ p: 3, '&:last-child': { pb: 3 } }}
          >
            <Typography variant="h6" component="h2">
              {tab === 'signin' ? 'Welcome back' : 'Register your restaurant'}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
              {tab === 'signin'
                ? "Sign in to manage today's bookings and tables."
                : 'Set up your floor in a couple of minutes.'}
            </Typography>
            {tab === 'signin' ? <SignInForm /> : <RegisterForm />}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
