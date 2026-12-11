'use client';

import Box from '@mui/material/Box';

/** A chair seen from above: seat plus a 3px backrest on the side away from the table. */
function Chair({ back, active }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'block',
        boxSizing: 'border-box',
        width: 16,
        height: 11,
        borderRadius: '4px',
        bgcolor: active ? '#cfe5e2' : '#e3e8ee',
        borderStyle: 'solid',
        borderColor: active ? '#5f8f8a' : '#c3cccb',
        borderWidth: 0,
        [back === 'top' ? 'borderTopWidth' : 'borderBottomWidth']: '3px',
      }}
    />
  );
}

function Row({ count, back, active }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', gap: '6px', minHeight: 11 }}>
      {Array.from({ length: count }, (_, i) => (
        <Chair key={i} back={back} active={active} />
      ))}
    </Box>
  );
}

/** Top-down table illustration with chairs matching the seat count. Decorative. */
export default function TableFigure({ seats, active = true }) {
  const n = Math.max(1, Math.min(Number(seats) || 0, 12));
  const top = Math.ceil(n / 2);
  const bottom = n - top;
  const cols = Math.max(top, 1);
  return (
    <Box aria-hidden="true" sx={{ display: 'grid', gap: '6px', justifyItems: 'center', py: 1 }}>
      <Row count={top} back="top" active={active} />
      <Box
        sx={{
          width: Math.max(cols * 22 + 10, 44),
          height: 40,
          borderRadius: '8px',
          bgcolor: active ? '#eef5f4' : '#f1f3f5',
          border: '2px solid',
          borderColor: active ? '#5f8f8a' : '#c3cccb',
        }}
      />
      <Row count={bottom} back="bottom" active={active} />
    </Box>
  );
}
