'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import PhoneIcon from '@mui/icons-material/Phone';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import TableOptionCard from './TableOptionCard';
import BusyIcon from './BusyIcon';
import RestaurantLoader from '@/components/loader/RestaurantLoader';
import { api } from '@/lib/api';
import { addMinutesISO, localDateStr, nextSlot, timeSlots, toISO } from '@/lib/time';
import { mapServerFields, pastTimeError, rules, validateAll } from '@/lib/validation';

const SCHEMA = {
  date: rules.date,
  time: rules.time,
  partySize: rules.partySize,
  guestName: rules.guestName,
  phone: rules.phoneOptional,
};
const SERVER_FIELDS = { guestPhone: 'phone', start: 'time', end: 'time' };

const DURATIONS = [60, 90, 120];

function SectionTitle({ children }) {
  return (
    <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700, mb: 2 }}>
      {children}
    </Typography>
  );
}

export default function NewBookingDialog({ open, onClose, onBooked, restaurant, initialDate, initialTime, initialTableId }) {
  const openTime = restaurant?.open_time || '11:00:00';
  const closeTime = restaurant?.close_time || '23:00:00';

  const [date, setDate] = useState(initialDate);
  const [duration, setDuration] = useState(90);
  const [time, setTime] = useState('');
  const [partySize, setPartySize] = useState('2');
  const [tables, setTables] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [guestName, setGuestName] = useState('');
  const [phone, setPhone] = useState('');
  const [source, setSource] = useState('phone');
  const [error, setError] = useState('');
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [errors, setErrors] = useState({});
  const [info, setInfo] = useState('');
  const [fromTile, setFromTile] = useState(false);
  const [scrollToId, setScrollToId] = useState(null);
  // initialTableId is applied only on the first availability load after opening.
  const pendingTableRef = useRef(null);
  const gridRef = useRef(null);

  const slots = useMemo(() => timeSlots(openTime, closeTime, duration), [openTime, closeTime, duration]);

  // Reset the form each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    const s = timeSlots(openTime, closeTime, 90);
    const today = localDateStr();
    const start = initialDate && initialDate > today ? initialDate : today;
    let t = '';
    if (initialTime) t = s.includes(initialTime) ? initialTime : s.find((slot) => slot >= initialTime) || '';
    if (!t) t = nextSlot(s, start);
    setDate(start);
    setDuration(90);
    setTime(t);
    pendingTableRef.current = initialTableId ?? null;
    setInfo('');
    setFromTile(false);
    setScrollToId(null);
    setErrors({});
    setPartySize('2');
    setTables([]);
    setSelectedId(null);
    setGuestName('');
    setPhone('');
    setSource('phone');
    setError('');
    setSubmitting(false);
  }, [open, initialDate, initialTime, initialTableId, openTime, closeTime]);

  // Keep the chosen time inside the allowed slots.
  useEffect(() => {
    if (!open || !slots.length || !time || slots.includes(time)) return;
    setTime(slots[slots.length - 1] < time ? slots[slots.length - 1] : nextSlot(slots, date));
  }, [open, slots, time, date]);

  const size = parseInt(partySize, 10);

  // Live availability whenever date, time, duration or party size change.
  useEffect(() => {
    if (!open || rules.date(date) || !time || !slots.includes(time) || rules.partySize(partySize)) return;
    let cancelled = false;
    const start = toISO(date, time);
    const end = addMinutesISO(start, duration);
    setLoadingAvail(true);
    api(`/api/availability?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}&partySize=${size}`)
      .then((list) => {
        if (cancelled) return;
        const rows = Array.isArray(list) ? list : [];
        setTables(rows);
        const best = rows.find((t) => t.bestFit);
        const pending = pendingTableRef.current;
        pendingTableRef.current = null;
        if (pending != null) {
          const wanted = rows.find((t) => String(t.id) === String(pending));
          if (wanted && wanted.available) {
            setSelectedId(wanted.id);
            setFromTile(true);
            setScrollToId(wanted.id);
            return;
          }
          setSelectedId(best ? best.id : null);
          setInfo(`${wanted ? wanted.name : 'That table'} isn't free at that time. We picked the best free table instead.`);
          return;
        }
        setSelectedId((prev) =>
          rows.some((t) => t.id === prev && t.available) ? prev : best ? best.id : null
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setTables([]);
        setSelectedId(null);
        setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingAvail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, date, time, duration, size, partySize, slots, reloadKey]);

  // Scroll the pre-selected table card into view once it is rendered.
  useEffect(() => {
    if (scrollToId == null || loadingAvail) return;
    const el = gridRef.current?.querySelector(`[data-table-id="${scrollToId}"]`);
    if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    setScrollToId(null);
  }, [scrollToId, loadingAvail, tables]);

  const selectedTable = tables.find((t) => t.id === selectedId);

  const values = { date, time, partySize, guestName, phone };
  const setters = { date: setDate, time: setTime, partySize: setPartySize, guestName: setGuestName, phone: setPhone };
  const fieldProps = (key) => ({
    value: values[key],
    onChange: (e) => {
      const value = e.target.value;
      setters[key](value);
      if (errors[key]) setErrors((er) => ({ ...er, [key]: SCHEMA[key](value) }));
    },
    onBlur: () => setErrors((er) => ({ ...er, [key]: SCHEMA[key](values[key]) })),
    error: Boolean(errors[key]),
    helperText: errors[key] || ' ',
  });

  async function confirm() {
    setError('');
    const found = validateAll(values, SCHEMA);
    if (!found.date && !found.time) {
      const past = pastTimeError(date, time);
      if (past) found.time = past;
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    if (!selectedId) {
      setError('Choose a free table first.');
      return;
    }
    setSubmitting(true);
    const start = toISO(date, time);
    const end = addMinutesISO(start, duration);
    try {
      const reservation = await api('/api/reservations', {
        method: 'POST',
        body: {
          tableId: selectedId,
          guestName: guestName.trim(),
          guestPhone: phone.trim() || undefined,
          partySize: size,
          start,
          end,
          source,
        },
      });
      setSubmitting(false);
      onBooked(reservation);
    } catch (err) {
      setSubmitting(false);
      setErrors(mapServerFields(err.fields, SERVER_FIELDS));
      setError(err.message);
      setReloadKey((k) => k + 1);
    }
  }

  const availableCount = tables.filter((t) => t.available).length;

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} maxWidth="md" fullWidth aria-labelledby="new-booking-title">
      <DialogTitle id="new-booking-title">
        New booking
        {fromTile && selectedTable && (
          <Typography component="span" variant="body2" sx={{ display: 'block', color: 'text.secondary', fontWeight: 400 }}>
            Booking {selectedTable.name} at {time}
          </Typography>
        )}
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3}>
          <Box component="section">
            <SectionTitle>When and how many</SectionTitle>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' } }}>
              <TextField
                label="Date"
                type="date"
                required
                {...fieldProps('date')}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: localDateStr() } }}
              />
              <TextField
                select
                label="Time"
                required
                {...fieldProps('time')}
                slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
              >
                {slots.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </TextField>
              <TextField
                select
                label="Duration"
                required
                helperText=" "
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
              >
                {DURATIONS.map((d) => (
                  <option key={d} value={d}>
                    {d} minutes
                  </option>
                ))}
              </TextField>
              <TextField
                label="Party size"
                type="number"
                required
                {...fieldProps('partySize')}
                slotProps={{ htmlInput: { min: 1, max: 50, step: 1 }, inputLabel: { shrink: true } }}
              />
            </Box>
          </Box>

          <Box component="section">
            <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
              <SectionTitle>Choose a table</SectionTitle>
              {!loadingAvail && tables.length > 0 && (
                <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
                  {availableCount} of {tables.length} free at {time}
                </Typography>
              )}
            </Box>
            {info && (
              <Alert severity="info" role="note" sx={{ mb: 2 }}>
                {info}
              </Alert>
            )}
            {loadingAvail ? (
              <RestaurantLoader variant="section" label="Checking which tables are free…" restaurantName={restaurant?.name} />
            ) : tables.length === 0 ? (
              <Typography sx={{ color: 'text.secondary' }}>
                {rules.partySize(partySize) ? 'Enter a party size from 1 to 50 to see free tables.' : 'No active tables to show.'}
              </Typography>
            ) : (
              <Box
                ref={gridRef}
                sx={{
                  display: 'grid',
                  gap: 2,
                  gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: 'repeat(4, 1fr)' },
                }}
              >
                {tables.map((t) => (
                  <Box key={t.id} data-table-id={t.id} sx={{ display: 'grid' }}>
                    <TableOptionCard table={t} selected={t.id === selectedId} onSelect={setSelectedId} />
                  </Box>
                ))}
              </Box>
            )}
          </Box>

          <Box component="section">
            <SectionTitle>Guest details</SectionTitle>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <TextField
                label="Guest name"
                required
                {...fieldProps('guestName')}
                slotProps={{ htmlInput: { maxLength: 120 }, inputLabel: { shrink: true } }}
              />
              <TextField label="Phone" type="tel" {...fieldProps('phone')} slotProps={{ inputLabel: { shrink: true } }} />
            </Box>
            <Typography variant="overline" component="p" id="booked-via-label" sx={{ color: 'text.secondary', mt: 1, mb: 1, lineHeight: 1.5 }}>
              Booked via
            </Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              color="primary"
              value={source}
              onChange={(_e, v) => v && setSource(v)}
              aria-labelledby="booked-via-label"
            >
              <ToggleButton value="phone" sx={{ height: 48, textTransform: 'none', fontWeight: 600, gap: 1 }}>
                <PhoneIcon fontSize="small" />
                Phone call
              </ToggleButton>
              <ToggleButton value="walk_in" sx={{ height: 48, textTransform: 'none', fontWeight: 600, gap: 1 }}>
                <DirectionsWalkIcon fontSize="small" />
                Walk-in
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={submitting} color="inherit">
          Cancel
        </Button>
        <Button
          variant="contained"
          size="large"
          onClick={confirm}
          disabled={submitting}
          startIcon={submitting ? <BusyIcon label="Saving booking" /> : undefined}
        >
          Confirm booking
        </Button>
      </DialogActions>
    </Dialog>
  );
}
