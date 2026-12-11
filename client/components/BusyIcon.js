'use client';

import Box from '@mui/material/Box';
import RestaurantLoader from '@/components/loader/RestaurantLoader';

/**
 * Inline loader for buttons. Wrapped in aria-hidden so the button's accessible
 * name stays exactly its text (E2E selectors match "Confirm booking" etc.).
 */
export default function BusyIcon({ label = 'Working' }) {
  return (
    <Box component="span" aria-hidden="true" sx={{ display: 'inline-flex', alignItems: 'center' }}>
      <RestaurantLoader variant="inline" label={label} />
    </Box>
  );
}
