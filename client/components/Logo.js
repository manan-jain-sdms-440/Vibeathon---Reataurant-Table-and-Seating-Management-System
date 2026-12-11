'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TableRestaurantIcon from '@mui/icons-material/TableRestaurant';

/** TableGuard mark. `inverse` = white box with a teal icon and white text (for the teal brand panel). */
export default function Logo({ subtitle, inverse = false }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
      <Box
        sx={{
          width: 36,
          height: 36,
          borderRadius: '9px',
          bgcolor: inverse ? '#fff' : 'primary.main',
          color: inverse ? 'primary.main' : '#fff',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
        }}
      >
        <TableRestaurantIcon fontSize="small" />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: 800, lineHeight: 1.1, color: inverse ? '#fff' : 'text.primary' }} noWrap>
          {subtitle || 'TableGuard'}
        </Typography>
        {subtitle && (
          <Typography
            variant="caption"
            sx={{ color: inverse ? 'rgba(255,255,255,0.9)' : 'text.secondary', lineHeight: 1 }}
            noWrap
          >
            TableGuard
          </Typography>
        )}
      </Box>
    </Box>
  );
}
