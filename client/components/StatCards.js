'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import GroupsIcon from '@mui/icons-material/Groups';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import TableBarIcon from '@mui/icons-material/TableBar';

/** Compact inline KPI chips for the dashboard header strip. */
export default function StatCards({ bookings, guests, seated, free, totalTables, freeLabel = 'Free tables', loading = false }) {
  const items = [
    { label: 'Bookings', value: bookings, Icon: EventAvailableIcon, color: 'primary.main' },
    { label: 'Guests', value: guests, Icon: GroupsIcon, color: 'primary.main' },
    { label: 'Seated now', value: seated, Icon: RestaurantIcon, color: 'success.main' },
    {
      label: freeLabel,
      value: totalTables != null ? `${free}/${totalTables}` : free,
      Icon: TableBarIcon,
      color: '#5f8f8a',
    },
  ];
  return (
    <Box
      role="group"
      aria-label="Day summary"
      sx={{
        display: 'flex',
        gap: 1,
        flexWrap: { xs: 'nowrap', md: 'wrap' },
        overflowX: { xs: 'auto', md: 'visible' },
        minWidth: 0,
      }}
    >
      {items.map(({ label, value, Icon, color }) => (
        <Box
          key={label}
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 1,
            height: 40,
            px: 1.5,
            flexShrink: 0,
            whiteSpace: 'nowrap',
            border: 1,
            borderColor: 'divider',
            borderRadius: '10px',
            bgcolor: 'background.paper',
          }}
        >
          <Icon aria-hidden="true" sx={{ fontSize: 18, color }} />
          <Typography component="span" sx={{ fontWeight: 700, fontSize: '1rem', lineHeight: 1 }}>
            {loading ? '–' : value}
          </Typography>
          <Typography component="span" variant="body2" sx={{ color: 'text.secondary', lineHeight: 1 }}>
            {label}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
