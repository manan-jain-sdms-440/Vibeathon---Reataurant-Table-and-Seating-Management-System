'use client';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { fmtRange } from '@/lib/time';

/** A clickable table card. The button's accessible name begins with the table name. */
export default function TableOptionCard({ table, selected, onSelect }) {
  let statusText = 'Available';
  let state = 'available';
  if (table.tooSmall) {
    statusText = `Seats only ${table.seats}`;
    state = 'tooSmall';
  } else if (table.conflict) {
    statusText = `Booked by ${table.conflict.guest_name} ${fmtRange(table.conflict.starts_at, table.conflict.ends_at)}`;
    state = 'booked';
  }
  const disabled = !table.available;

  const borderColor = selected ? 'primary.main' : disabled ? 'divider' : 'success.main';

  return (
    <Card
      data-state={state}
      sx={{
        border: 2,
        borderColor,
        bgcolor: selected ? 'primary.light' : disabled ? '#f5f6f8' : 'background.paper',
        opacity: disabled ? 0.75 : 1,
        transition: 'border-color 120ms, background-color 120ms',
      }}
    >
      <CardActionArea
        disabled={disabled}
        onClick={() => onSelect(table.id)}
        aria-pressed={selected}
        aria-label={`${table.name}, ${table.seats} seats, ${table.area}, ${statusText}${table.bestFit ? ', best fit' : ''}`}
        sx={{ p: 1.5, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0.5 }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Typography sx={{ fontWeight: 800, fontSize: '1.1rem' }}>{table.name}</Typography>
          {selected && <CheckCircleIcon color="primary" fontSize="small" />}
        </Box>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {table.seats} seats, {table.area}
        </Typography>
        <Typography
          variant="body2"
          sx={{
            fontWeight: 600,
            color: state === 'available' ? 'success.main' : state === 'booked' ? 'warning.main' : 'text.secondary',
          }}
        >
          {statusText}
        </Typography>
        {table.bestFit && (
          <Box>
            <Chip label="Best fit" size="small" color="secondary" />
          </Box>
        )}
      </CardActionArea>
    </Card>
  );
}
