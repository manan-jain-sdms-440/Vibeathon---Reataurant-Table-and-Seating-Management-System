'use client';

import { useMemo } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import StatusChip from './StatusChip';
import BusyIcon from './BusyIcon';
import { paneHeaderSx, paneSx } from './FloorView';
import RestaurantLoader from '@/components/loader/RestaurantLoader';
import { fmtTime } from '@/lib/time';

const SOURCE_LABELS = { phone: 'Phone', walk_in: 'Walk-in', online: 'Online' };

const ACTIONS = {
  booked: [
    { label: 'Seat', status: 'seated', color: 'success', variant: 'contained' },
    { label: 'Cancel', status: 'cancelled', color: 'error', variant: 'outlined' },
    { label: 'No-show', status: 'no_show', color: 'warning', variant: 'outlined' },
  ],
  seated: [{ label: 'Done', status: 'completed', color: 'primary', variant: 'contained' }],
};

// Rendered as tabs (role=tab), so their names never collide with the Seat/Done/Cancel buttons.
export const STATUS_FILTERS = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'upcoming', label: 'Upcoming', match: (r) => r.status === 'booked' },
  { key: 'seated', label: 'Seated', match: (r) => r.status === 'seated' },
  { key: 'done', label: 'Done', match: (r) => r.status === 'completed' },
  { key: 'cancelled', label: 'Cancelled', match: (r) => r.status === 'cancelled' || r.status === 'no_show' },
];

function CountBadge({ value, active }) {
  return (
    <Box
      component="span"
      sx={{
        minWidth: 22,
        px: 0.75,
        borderRadius: '10px',
        fontSize: '0.75rem',
        fontWeight: 700,
        lineHeight: '20px',
        textAlign: 'center',
        bgcolor: active ? 'primary.main' : '#e8edf1',
        color: active ? '#fff' : 'text.primary',
      }}
    >
      {value}
    </Box>
  );
}

export default function BookingsTable({
  reservations,
  onAction,
  busyId,
  busyStatus,
  onNewBooking,
  tableFilter = null,
  onClearTable,
  statusFilter = 'all',
  onStatusFilter,
  loading = false,
  loaderLabel,
  restaurantName,
}) {
  const byTable = useMemo(
    () => (tableFilter ? reservations.filter((r) => r.table_id === tableFilter.id) : reservations),
    [reservations, tableFilter]
  );
  const counts = useMemo(
    () => Object.fromEntries(STATUS_FILTERS.map((f) => [f.key, byTable.filter(f.match).length])),
    [byTable]
  );
  const shown = useMemo(() => {
    const f = STATUS_FILTERS.find((x) => x.key === statusFilter) || STATUS_FILTERS[0];
    return byTable.filter(f.match).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
  }, [byTable, statusFilter]);

  const total = reservations.length;
  const countText = loading
    ? ''
    : shown.length === total
      ? `${total} ${total === 1 ? 'booking' : 'bookings'}`
      : `${shown.length} of ${total}`;

  function clearFilters() {
    onClearTable?.();
    onStatusFilter?.('all');
  }

  let body;
  if (loading) {
    body = (
      <Box sx={{ flex: 1, minHeight: 220, display: 'grid', placeItems: 'center', p: 2 }}>
        <RestaurantLoader variant="section" label={loaderLabel || 'Loading bookings…'} restaurantName={restaurantName} />
      </Box>
    );
  } else if (total === 0) {
    body = (
      <Box sx={{ flex: 1, display: 'grid', placeItems: 'center', p: { xs: 4, md: 6 }, textAlign: 'center' }}>
        <Box>
          <EventBusyIcon aria-hidden="true" sx={{ fontSize: 44, color: 'text.secondary', mb: 1 }} />
          <Typography variant="h6" component="p">
            No bookings for this day
          </Typography>
          <Typography sx={{ color: 'text.secondary', mb: 2 }}>
            Add a phone or walk-in booking, or share your guest booking link.
          </Typography>
          {onNewBooking && (
            <Button variant="contained" onClick={onNewBooking}>
              Add a booking
            </Button>
          )}
        </Box>
      </Box>
    );
  } else if (shown.length === 0) {
    body = (
      <Box sx={{ flex: 1, display: 'grid', placeItems: 'center', p: 4, textAlign: 'center' }}>
        <Box>
          <Typography sx={{ color: 'text.secondary', mb: 1 }}>No bookings match these filters.</Typography>
          <Button variant="text" onClick={clearFilters}>
            Clear filters
          </Button>
        </Box>
      </Box>
    );
  } else {
    body = (
      <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        <Table aria-label="Bookings" size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell sx={{ pl: 2 }}>Time</TableCell>
              <TableCell>Guest</TableCell>
              <TableCell align="right">Party</TableCell>
              <TableCell>Table</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right" sx={{ pr: 2 }}>
                Actions
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.map((r) => {
              const inactive = r.status === 'cancelled' || r.status === 'no_show';
              const tone = inactive ? 'text.secondary' : 'text.primary';
              const meta = [r.guest_phone, SOURCE_LABELS[r.source] || r.source].filter(Boolean).join(', ');
              return (
                <TableRow key={r.id} hover>
                  <TableCell sx={{ pl: 2, whiteSpace: 'nowrap' }}>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: tone }}>
                      {fmtTime(r.starts_at)}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      to {fmtTime(r.ends_at)}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ minWidth: 140 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, color: tone }}>
                      {r.guest_name}
                    </Typography>
                    {meta && (
                      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                        {meta}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right" sx={{ color: tone }}>
                    {r.party_size}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700, color: tone }}>{r.table_name}</TableCell>
                  <TableCell>
                    <StatusChip status={r.status} />
                  </TableCell>
                  <TableCell align="right" sx={{ pr: 2 }}>
                    <Box sx={{ display: 'inline-flex', gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {(ACTIONS[r.status] || []).map((a) => (
                        <Button
                          key={a.status}
                          size="small"
                          color={a.color}
                          variant={a.variant}
                          disabled={busyId === r.id}
                          startIcon={
                            busyId === r.id && busyStatus === a.status ? <BusyIcon label={`${a.label} in progress`} /> : undefined
                          }
                          onClick={() => onAction(r, a.status)}
                        >
                          {a.label}
                        </Button>
                      ))}
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    );
  }

  return (
    <Paper variant="outlined" component="section" aria-labelledby="bookings-title" sx={paneSx}>
      <Box sx={{ ...paneHeaderSx, pb: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', minHeight: 40 }}>
          <Typography id="bookings-title" variant="subtitle1" component="h2">
            Bookings
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }} aria-live="polite">
            {countText}
          </Typography>
          {tableFilter && (
            <Chip
              icon={<FilterAltIcon aria-hidden="true" />}
              label={`Table ${tableFilter.name}`}
              aria-label={`Table ${tableFilter.name} filter, clear`}
              color="primary"
              variant="outlined"
              onClick={onClearTable}
              onDelete={onClearTable}
              sx={{ ml: 'auto' }}
            />
          )}
        </Box>
        <Tabs
          value={statusFilter}
          onChange={(_e, v) => onStatusFilter?.(v)}
          variant="scrollable"
          scrollButtons={false}
          aria-label="Filter bookings by status"
          sx={{ minHeight: 44, mt: 0.5, '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0' } }}
        >
          {STATUS_FILTERS.map((f) => (
            <Tab
              key={f.key}
              value={f.key}
              id={`bookings-tab-${f.key}`}
              aria-controls="bookings-panel"
              disabled={loading}
              label={
                <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
                  {f.label}
                  <CountBadge value={loading ? '–' : counts[f.key]} active={statusFilter === f.key} />
                </Box>
              }
              sx={{ minHeight: 44, minWidth: 0, px: 1.5, textTransform: 'none', fontWeight: 600 }}
            />
          ))}
        </Tabs>
      </Box>
      <Box
        id="bookings-panel"
        role="tabpanel"
        aria-labelledby={`bookings-tab-${statusFilter}`}
        sx={{ flex: 1, minHeight: { md: 0 }, display: 'flex', flexDirection: 'column', overflow: { md: 'hidden' } }}
      >
        {body}
      </Box>
    </Paper>
  );
}
