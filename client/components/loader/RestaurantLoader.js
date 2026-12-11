'use client';

import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { alpha, keyframes, useTheme } from '@mui/material/styles';

/*
 * TableGuard "table being set" loader.
 * A round table seen from above: four place settings (chair, plate, fork and
 * knife) are laid one by one, then cleared in turn, while the candle in the
 * centre flickers and the table breathes. The inline variant is a single place
 * setting whose plate rim turns, drawn in currentColor.
 */

const PHRASES = [
  'Setting your tables…',
  'Checking the floor…',
  'Polishing the glasses…',
  'Folding the napkins…',
  'Lighting the candles…',
];

const PHRASE_MS = 1600;
const SEAT_ANGLES = [0, 90, 180, 270];

const setPlace = keyframes`
  0%   { opacity: 0; transform: scale(0.55); }
  12%  { opacity: 1; transform: scale(1.06); }
  18%  { opacity: 1; transform: scale(1); }
  72%  { opacity: 1; transform: scale(1); }
  86%, 100% { opacity: 0; transform: scale(0.55); }
`;

const breathe = keyframes`
  0%, 100% { transform: scale(1); }
  50%      { transform: scale(1.035); }
`;

const flicker = keyframes`
  0%, 100% { transform: scale(1);    opacity: 0.35; }
  30%      { transform: scale(1.25); opacity: 0.55; }
  60%      { transform: scale(0.9);  opacity: 0.3; }
`;

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

const phraseIn = keyframes`
  from { opacity: 0; transform: translateY(4px); }
  to   { opacity: 1; transform: translateY(0); }
`;

const reducedMotion = '@media (prefers-reduced-motion: reduce)';

function readStoredRestaurantName() {
  try {
    const raw = window.localStorage.getItem('tg_restaurant');
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.name === 'string' ? parsed.name : '';
  } catch {
    return '';
  }
}

function TableScene({ size }) {
  const theme = useTheme();
  const { primary, secondary, background } = theme.palette;

  return (
    <Box
      component="svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      sx={{
        display: 'block',
        overflow: 'visible',
        '& .tg-anim': { transformBox: 'fill-box', transformOrigin: 'center' },
        '& .tg-table': { animation: `${breathe} 2.4s ease-in-out infinite` },
        '& .tg-seat': {
          animation: `${setPlace} 3.2s cubic-bezier(0.34, 1.3, 0.64, 1) infinite both`,
        },
        '& .tg-glow': { animation: `${flicker} 1.3s ease-in-out infinite` },
        [reducedMotion]: {
          '& .tg-table, & .tg-seat, & .tg-glow': {
            animation: 'none',
            opacity: 1,
            transform: 'none',
          },
          '& .tg-glow': { opacity: 0.4 },
        },
      }}
    >
      {/* soft floor shadow */}
      <ellipse cx="50" cy="53" rx="30" ry="29" fill={alpha(primary.main, 0.08)} />

      {/* table top */}
      <g className="tg-anim tg-table">
        <circle cx="50" cy="50" r="26" fill={alpha(primary.light, 0.55)} stroke={primary.main} strokeWidth="2.4" />
        <circle cx="50" cy="50" r="21.5" fill="none" stroke={alpha(primary.main, 0.18)} strokeWidth="0.8" strokeDasharray="2 2.4" />
      </g>

      {/* chairs + place settings, one per side */}
      {SEAT_ANGLES.map((angle, i) => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          <g className="tg-anim tg-seat" style={{ animationDelay: `${i * 0.4}s` }}>
            {/* chair, outside the table rim */}
            <rect x="40" y="4.5" width="20" height="9" rx="4.5" fill={secondary.main} />
            <rect x="43" y="7.5" width="14" height="3" rx="1.5" fill={alpha('#ffffff', 0.35)} />
            {/* plate on the table */}
            <circle cx="50" cy="34" r="6.2" fill={background.paper} stroke={primary.main} strokeWidth="1.4" />
            <circle cx="50" cy="34" r="3.6" fill="none" stroke={alpha(primary.main, 0.45)} strokeWidth="0.9" />
            {/* fork (left) */}
            <path
              d="M41.2 29.5 v4.2 M42.4 29.5 v4.2 M43.6 29.5 v4.2 M41.2 33.7 q1.2 1.4 2.4 0 M42.4 34.6 v4.6"
              fill="none"
              stroke={primary.dark}
              strokeWidth="0.75"
              strokeLinecap="round"
            />
            {/* knife (right) */}
            <path
              d="M57.6 29.4 q1.9 2.2 0 5.4 Z M57.6 34.8 v4.4"
              fill={primary.dark}
              stroke={primary.dark}
              strokeWidth="0.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>
      ))}

      {/* centrepiece candle */}
      <circle className="tg-anim tg-glow" cx="50" cy="50" r="6.5" fill={secondary.main} />
      <circle cx="50" cy="50" r="3" fill={secondary.main} />
      <circle cx="50" cy="49.2" r="1.1" fill={alpha('#ffffff', 0.85)} />
    </Box>
  );
}

function InlineGlyph() {
  return (
    <Box
      component="svg"
      viewBox="0 0 24 24"
      width={20}
      height={20}
      aria-hidden="true"
      focusable="false"
      sx={{
        display: 'block',
        '& .tg-rim': {
          transformBox: 'view-box',
          transformOrigin: '12px 12px',
          animation: `${spin} 1.1s linear infinite`,
        },
        [reducedMotion]: { '& .tg-rim': { animation: 'none' } },
      }}
    >
      {/* fork */}
      <path d="M2.6 5v4.2M4 5v4.2M5.4 5v4.2M2.6 9.2q1.4 1.6 2.8 0M4 10.2V19" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      {/* knife */}
      <path d="M20 5q2.4 2.8 0 6.6ZM20 11.6V19" fill="currentColor" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      {/* plate */}
      <circle cx="12" cy="12" r="5.6" fill="none" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.6" />
      <circle className="tg-rim" cx="12" cy="12" r="5.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="12 23.2" />
      <circle cx="12" cy="12" r="2.4" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" />
    </Box>
  );
}

export default function RestaurantLoader({ variant = 'page', label, restaurantName }) {
  const theme = useTheme();
  const ariaLabel = label || 'Loading';
  const [storedName, setStoredName] = useState('');
  const [phraseIndex, setPhraseIndex] = useState(0);
  const isInline = variant === 'inline';

  useEffect(() => {
    if (isInline || restaurantName) return;
    setStoredName(readStoredRestaurantName());
  }, [isInline, restaurantName]);

  useEffect(() => {
    if (isInline || label) return undefined;
    const id = setInterval(() => setPhraseIndex((n) => (n + 1) % PHRASES.length), PHRASE_MS);
    return () => clearInterval(id);
  }, [isInline, label]);

  if (isInline) {
    return (
      <Box
        component="span"
        role="progressbar"
        aria-label={ariaLabel}
        aria-busy="true"
        sx={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'inherit', verticalAlign: 'middle', lineHeight: 0 }}
      >
        <InlineGlyph />
      </Box>
    );
  }

  const isPage = variant !== 'section';
  const name = restaurantName || storedName;
  const message = label || PHRASES[phraseIndex];

  return (
    <Box
      role="progressbar"
      aria-label={ariaLabel}
      aria-busy="true"
      sx={
        isPage
          ? {
              position: 'fixed',
              inset: 0,
              zIndex: theme.zIndex.modal + 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              bgcolor: alpha(theme.palette.background.default, 0.85),
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
            }
          : {
              width: '100%',
              minHeight: 180,
              py: 3,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1.5,
            }
      }
    >
      <TableScene size={isPage ? 96 : 64} />
      <Box sx={{ textAlign: 'center', minHeight: isPage ? 48 : 40 }}>
        {name ? (
          <Typography
            component="div"
            sx={{
              fontVariant: 'small-caps',
              fontSize: isPage ? '0.95rem' : '0.85rem',
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: 'primary.dark',
              lineHeight: 1.4,
            }}
          >
            {name}
          </Typography>
        ) : null}
        <Typography
          key={message}
          component="div"
          variant={isPage ? 'body1' : 'body2'}
          sx={{
            color: 'text.secondary',
            animation: `${phraseIn} 320ms ease-out`,
            [reducedMotion]: { animation: 'none' },
          }}
        >
          {message}
        </Typography>
      </Box>
    </Box>
  );
}
