'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import Logo from '@/components/Logo';
import BusyIcon from '@/components/BusyIcon';
import RestaurantLoader from '@/components/loader/RestaurantLoader';
import { api } from '@/lib/api';
import { addMinutesISO, fmtLongDate, fmtTime, localDateStr, nextSlot, timeSlots, toISO } from '@/lib/time';

import { mapServerFields, pastTimeError, rules, validateAll } from '@/lib/validation';

const DURATION = 90;
const SCHEMA = {
  date: rules.date,
  time: rules.time,
  partySize: rules.partySize,
  name: rules.guestName,
  phone: rules.phoneRequired,
};
const SERVER_FIELDS = { guestName: 'name', guestPhone: 'phone', start: 'time', end: 'time' };

// Provisional name from the slug ("the-spice-route" → "The Spice Route") until the API answers.
function slugToName(slug) {
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

export default function GuestBookingPage() {
  const params = useParams();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;

  const [restaurant, setRestaurant] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [partySize, setPartySize] = useState('2');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const [errors, setErrors] = useState({});

  const values = { date, time, partySize, name, phone };
  const setters = { date: setDate, time: setTime, partySize: setPartySize, name: setName, phone: setPhone };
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

  const slots = useMemo(
    () => (restaurant ? timeSlots(restaurant.open_time, restaurant.close_time, DURATION) : []),
    [restaurant]
  );

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    api(`/api/public/${encodeURIComponent(slug)}`, { auth: false })
      .then((r) => {
        if (cancelled) return;
        setRestaurant(r);
        const today = localDateStr();
        setDate(today);
        setTime(nextSlot(timeSlots(r.open_time, r.close_time, DURATION), today));
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err.status === 404 ? 'We could not find this restaurant. Check the booking link and try again.' : err.message
        );
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    const found = validateAll(values, SCHEMA);
    if (!found.date && !found.time) {
      const past = pastTimeError(date, time);
      if (past) found.time = past;
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    const size = parseInt(partySize, 10);
    setSubmitting(true);
    const start = toISO(date, time);
    const end = addMinutesISO(start, DURATION);
    try {
      const data = await api(`/api/public/${encodeURIComponent(slug)}/reservations`, {
        method: 'POST',
        auth: false,
        body: { guestName: name.trim(), guestPhone: phone.trim() || undefined, partySize: size, start, end },
      });
      setConfirmed({
        tableName: data?.table_name || data?.reservation?.table_name,
        start: data?.reservation?.starts_at || start,
        end: data?.reservation?.ends_at || end,
        partySize: data?.reservation?.party_size || size,
        guestName: data?.reservation?.guest_name || name.trim(),
        date,
      });
    } catch (err) {
      setErrors(mapServerFields(err.fields, SERVER_FIELDS));
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function bookAnother() {
    setConfirmed(null);
    setName('');
    setPhone('');
    setPartySize('2');
    setError('');
    setErrors({});
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 3, md: 6 }, px: 2 }}>
      <Box sx={{ maxWidth: 560, mx: 'auto' }}>
        <Box sx={{ mb: 3 }}>
          <Logo />
        </Box>

        {loadError ? (
          <Alert severity="error">{loadError}</Alert>
        ) : !restaurant ? (
          <RestaurantLoader
            variant="page"
            label="Finding your table options…"
            restaurantName={slugToName(slug)}
          />
        ) : (
          <Card>
            <Box sx={{ bgcolor: 'primary.main', color: '#fff', px: { xs: 3, sm: 4 }, py: 3 }}>
              <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.7rem', sm: '2.1rem' } }}>
                {restaurant.name}
              </Typography>
              {restaurant.address && (
                <Typography sx={{ display: 'flex', alignItems: 'center', gap: 0.75, opacity: 0.9, mt: 0.5 }}>
                  <PlaceOutlinedIcon fontSize="small" />
                  {restaurant.address}
                </Typography>
              )}
              <Typography variant="body2" sx={{ opacity: 0.85, mt: 0.5 }}>
                Open {restaurant.open_time?.slice(0, 5)} to {restaurant.close_time?.slice(0, 5)}
              </Typography>
            </Box>
            <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
              {confirmed ? (
                <Box sx={{ textAlign: 'center', py: 2 }}>
                  <CheckCircleIcon sx={{ fontSize: 56, color: 'success.main', mb: 1 }} />
                  <Typography variant="h5" component="h2" sx={{ mb: 1 }}>
                    Booking confirmed
                  </Typography>
                  <Typography sx={{ color: 'text.secondary', mb: 3 }}>
                    Thanks, {confirmed.guestName}. Your table is reserved.
                  </Typography>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 1.5,
                      mb: 3,
                      textAlign: 'center',
                    }}
                  >
                    {[
                      { label: 'Table', value: confirmed.tableName || '–' },
                      { label: 'Time', value: fmtTime(confirmed.start) },
                      { label: 'Guests', value: confirmed.partySize },
                    ].map((it) => (
                      <Box key={it.label} sx={{ bgcolor: 'primary.light', borderRadius: '10px', p: 1.5 }}>
                        <Typography variant="body2" sx={{ color: 'primary.dark' }}>
                          {it.label}
                        </Typography>
                        <Typography variant="h6" component="p" sx={{ color: 'primary.dark' }}>
                          {it.value}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                  <Typography sx={{ mb: 3 }}>
                    Table {confirmed.tableName} on {fmtLongDate(confirmed.date)}, {fmtTime(confirmed.start)} to{' '}
                    {fmtTime(confirmed.end)}
                  </Typography>
                  <Button variant="outlined" size="large" onClick={bookAnother}>
                    Book another
                  </Button>
                </Box>
              ) : (
                <Box component="form" onSubmit={submit} noValidate>
                  <Typography variant="h6" component="h2" sx={{ mb: 0.5 }}>
                    Book a table
                  </Typography>
                  <Typography sx={{ color: 'text.secondary', mb: 3 }}>
                    Bookings last 90 minutes. We will pick the best free table for your group.
                  </Typography>
                  <Stack spacing={2.25}>
                    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' } }}>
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
                        label="Party size"
                        type="number"
                        required
                        {...fieldProps('partySize')}
                        slotProps={{ htmlInput: { min: 1, max: 50, step: 1 }, inputLabel: { shrink: true } }}
                      />
                    </Box>
                    <TextField
                      label="Your name"
                      autoComplete="name"
                      required
                      {...fieldProps('name')}
                      slotProps={{ htmlInput: { maxLength: 120 }, inputLabel: { shrink: true } }}
                    />
                    <TextField
                      label="Phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      {...fieldProps('phone')}
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                    {error && <Alert severity="error">{error}</Alert>}
                    <Button
                      type="submit"
                      variant="contained"
                      size="large"
                      disabled={submitting}
                      startIcon={submitting ? <BusyIcon label="Booking your table" /> : undefined}
                    >
                      Book table
                    </Button>
                  </Stack>
                </Box>
              )}
            </CardContent>
          </Card>
        )}
      </Box>
    </Box>
  );
}
