'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import GroupsIcon from '@mui/icons-material/Groups';
import PhoneIcon from '@mui/icons-material/Phone';
import SearchIcon from '@mui/icons-material/Search';
import TableBarIcon from '@mui/icons-material/TableBar';
import StatusChip from './StatusChip';
import BusyIcon from './BusyIcon';
import RestaurantLoader from '@/components/loader/RestaurantLoader';
import { fmtTime } from '@/lib/time';

const ACTIONS = {
  booked: [
    { label: 'Seat', status: 'seated', color: 'success', variant: 'contained' },
    { label: 'Cancel', status: 'cancelled', color: 'error', variant: 'outlined' },
    { label: 'No-show', status: 'no_show', color: 'warning', variant: 'outlined' },
  ],
  seated: [{ label: 'Done', status: 'completed', color: 'primary', variant: 'contained' }],
};

// Tabs (role=tab), so their names never collide with the Seat/Done/Cancel buttons.
const STATUS_FILTERS = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'upcoming', label: 'Upcoming', match: (r) => r.status === 'booked' },
  { key: 'seated', label: 'Seated', match: (r) => r.status === 'seated' },
  { key: 'done', label: 'Done', match: (r) => r.status === 'completed' },
  { key: 'cancelled', label: 'Cancelled', match: (r) => r.status === 'cancelled' || r.status === 'no_show' },
];

const TINT = {
  booked: { bg: '#fef3c7', text: '#92400e' },
  seated: { bg: '#dcfce7', text: '#166534' },
  completed: { bg: '#eef1f4', text: '#4b5563' },
  cancelled: { bg: '#fee2e2', text: '#991b1b' },
  no_show: { bg: '#fee2e2', text: '#991b1b' },
};

function CountBadge({ value, active }) {
  return (
    <Box
      component="span"
      sx={{
        minWidth: 20,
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

function Meta({ Icon, children }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: 'text.secondary', minWidth: 0 }}>
      <Icon aria-hidden="true" sx={{ fontSize: 16 }} />
      <Typography component="span" variant="body2" noWrap>
        {children}
      </Typography>
    </Box>
  );
}

export default function ReservationList({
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
  dateLabel,
  dateTitle,
  isToday,
  onPrevDay,
  onNextDay,
  onToday,
  nowMs = null,
}) {
  const [query, setQuery] = useState('');
  const panelRef = useRef(null);
  const scrolledFor = useRef(null);
  const isLive = (r) => r.status === 'booked' || r.status === 'seated';
  const isNow = (r) =>
    nowMs != null && isLive(r) && new Date(r.starts_at).getTime() <= nowMs && new Date(r.ends_at).getTime() > nowMs;

  const base = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return reservations.filter((r) => {
      if (tableFilter && r.table_id !== tableFilter.id) return false;
      if (!q) return true;
      if (String(r.guest_name || '').toLowerCase().includes(q)) return true;
      return qDigits.length > 0 && String(r.guest_phone || '').replace(/\D/g, '').includes(qDigits);
    });
  }, [reservations, tableFilter, query]);

  const counts = useMemo(
    () => Object.fromEntries(STATUS_FILTERS.map((f) => [f.key, base.filter(f.match).length])),
    [base]
  );
  const shown = useMemo(() => {
    const f = STATUS_FILTERS.find((x) => x.key === statusFilter) || STATUS_FILTERS[0];
    return base.filter(f.match).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
  }, [base, statusFilter]);

  // Today: on load, scroll the list to the first current or upcoming booking.
  const anchorId = useMemo(() => {
    if (nowMs == null) return null;
    const first = shown.find((r) => isLive(r) && new Date(r.ends_at).getTime() > nowMs);
    return first ? first.id : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, nowMs]);
  useEffect(() => {
    if (loading || nowMs == null || scrolledFor.current === dateTitle) return;
    scrolledFor.current = dateTitle;
    const panel = panelRef.current;
    const el = anchorId != null && panel ? panel.querySelector(`[data-booking-id="${anchorId}"]`) : null;
    if (el && panel) panel.scrollTo({ top: Math.max(0, el.offsetTop - 16) });
  }, [loading, nowMs, dateTitle, anchorId]);

  function clearFilters() {
    setQuery('');
    onClearTable?.();
    onStatusFilter?.('all');
  }

  let body;
  if (loading) {
    body = (
      <Box sx={{ minHeight: 220, height: '100%', display: 'grid', placeItems: 'center' }}>
        <RestaurantLoader variant="section" label={loaderLabel || 'Loading bookings…'} restaurantName={restaurantName} />
      </Box>
    );
  } else if (reservations.length === 0) {
    body = (
      <Box sx={{ py: 6, px: 2, textAlign: 'center' }}>
        <EventBusyIcon aria-hidden="true" sx={{ fontSize: 40, color: 'text.secondary', mb: 1 }} />
        <Typography sx={{ fontWeight: 700 }}>No bookings for this day</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Add a phone or walk-in booking, or share your guest booking link.
        </Typography>
      </Box>
    );
  } else if (shown.length === 0) {
    body = (
      <Box sx={{ py: 6, px: 2, textAlign: 'center' }}>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
          No bookings match these filters.
        </Typography>
        <Button variant="text" onClick={clearFilters}>
          Clear filters
        </Button>
      </Box>
    );
  } else {
    body = (
      <Box component="ul" aria-label="Bookings" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5 }}>
        {shown.map((r) => {
          const tint = TINT[r.status] || TINT.completed;
          const inactive = r.status === 'cancelled' || r.status === 'no_show';
          const actions = ACTIONS[r.status] || [];
          return (
            <Box
              component="li"
              key={r.id}
              data-status={r.status}
              data-booking-id={r.id}
              sx={{
                display: 'flex',
                gap: 1.5,
                p: 1.5,
                border: 1,
                borderColor: 'divider',
                borderRadius: '12px',
                bgcolor: 'background.paper',
              }}
            >
              <Box
                sx={{
                  width: 64,
                  flexShrink: 0,
                  borderRadius: '10px',
                  bgcolor: tint.bg,
                  color: tint.text,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  py: 1,
                }}
              >
                <Typography sx={{ fontWeight: 800, fontSize: '1rem', lineHeight: 1.2 }}>{fmtTime(r.starts_at)}</Typography>
                <Typography variant="body2" sx={{ fontSize: '0.75rem', fontWeight: 600 }}>
                  to {fmtTime(r.ends_at)}
                </Typography>
              </Box>
              <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography
                    sx={{ fontWeight: 700, flex: 1, minWidth: 0, color: inactive ? 'text.secondary' : 'text.primary' }}
                    noWrap
                  >
                    {r.guest_name}
                  </Typography>
                  {isNow(r) && (
                    <Box
                      component="span"
                      sx={{
                        px: 0.75,
                        borderRadius: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        lineHeight: '20px',
                        bgcolor: 'primary.main',
                        color: '#fff',
                        flexShrink: 0,
                      }}
                    >
                      Now
                    </Box>
                  )}
                  <StatusChip status={r.status} />
                </Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1.5, rowGap: 0.25 }}>
                  <Meta Icon={TableBarIcon}>{r.table_name}</Meta>
                  <Meta Icon={GroupsIcon}>{`${r.party_size} guests`}</Meta>
                  {r.guest_phone && <Meta Icon={PhoneIcon}>{r.guest_phone}</Meta>}
                </Box>
                {actions.length > 0 && (
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 0.5 }}>
                    {actions.map((a) => (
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
                )}
              </Box>
            </Box>
          );
        })}
      </Box>
    );
  }

  return (
    <Box
      component="section"
      aria-labelledby="reservations-title"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: { md: 0 },
        minWidth: 0,
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: '12px',
        overflow: { md: 'hidden' },
      }}
    >
      <Box sx={{ flex: 'none', px: 2, pt: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography id="reservations-title" variant="h6" component="h1" sx={{ flex: 1 }}>
            Reservations
          </Typography>
          <Button variant="outlined" size="small" onClick={onToday} disabled={isToday}>
            Today
          </Button>
        </Box>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            border: 1,
            borderColor: 'divider',
            borderRadius: '10px',
            bgcolor: 'background.default',
          }}
        >
          <Tooltip title="Previous day">
            <IconButton aria-label="Previous day" onClick={onPrevDay}>
              <ChevronLeftIcon />
            </IconButton>
          </Tooltip>
          <Typography component="h2" title={dateTitle} sx={{ flex: 1, textAlign: 'center', fontWeight: 700 }}>
            {dateLabel}
          </Typography>
          <Tooltip title="Next day">
            <IconButton aria-label="Next day" onClick={onNextDay}>
              <ChevronRightIcon />
            </IconButton>
          </Tooltip>
        </Box>
        <TextField
          size="small"
          label="Search guests"
          placeholder="Name or phone"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          slotProps={{
            inputLabel: { shrink: true },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" aria-hidden="true" />
                </InputAdornment>
              ),
            },
          }}
        />
        {tableFilter && (
          <Box>
            <Chip
              icon={<FilterAltIcon aria-hidden="true" />}
              label={`Table ${tableFilter.name}`}
              aria-label={`Table ${tableFilter.name} filter, clear`}
              color="primary"
              variant="outlined"
              onClick={onClearTable}
              onDelete={onClearTable}
            />
          </Box>
        )}
        <Tabs
          value={statusFilter}
          onChange={(_e, v) => onStatusFilter?.(v)}
          variant="scrollable"
          scrollButtons={false}
          aria-label="Filter bookings by status"
          sx={{ minHeight: 44, mx: -1, borderBottom: 1, borderColor: 'divider' }}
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
              sx={{ minHeight: 44, minWidth: 0, px: 1, textTransform: 'none', fontWeight: 600 }}
            />
          ))}
        </Tabs>
      </Box>

      <Box
        id="bookings-panel"
        ref={panelRef}
        role="tabpanel"
        aria-labelledby={`bookings-tab-${statusFilter}`}
        sx={{ position: 'relative', flex: 1, minHeight: { md: 0 }, overflowY: { md: 'auto' }, p: 2, bgcolor: '#fafbfc' }}
      >
        {body}
      </Box>

      <Box
        sx={{
          flex: 'none',
          position: 'sticky',
          bottom: 0,
          p: 2,
          borderTop: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Button fullWidth variant="contained" size="large" startIcon={<AddIcon />} onClick={onNewBooking}>
          New booking
        </Button>
      </Box>
    </Box>
  );
}
