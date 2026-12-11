'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Snackbar from '@mui/material/Snackbar';
import AppShell from '@/components/AppShell';
import FloorPlan from '@/components/FloorPlan';
import { computeFloor } from '@/components/FloorView';
import ReservationList from '@/components/ReservationList';
import NewBookingDialog from '@/components/NewBookingDialog';
import StatCards from '@/components/StatCards';
import RestaurantLoader from '@/components/loader/RestaurantLoader';
import { api } from '@/lib/api';
import { useAuthGuard } from '@/lib/auth';
import { addDays, dayRangeISO, fmtLongDate, fmtShortDate, fmtTime, localDateStr, timeSlots, toISO } from '@/lib/time';

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};

/** Next 30-minute slot strictly after `d`, e.g. 17:18 -> "17:30". */
function nextHalfHour(d = new Date()) {
  const mins = (Math.floor((d.getHours() * 60 + d.getMinutes()) / 30) * 30 + 30) % (24 * 60);
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

const STATUS_MESSAGES = {
  seated: 'Guest seated',
  completed: 'Booking completed, table is free',
  cancelled: 'Booking cancelled',
  no_show: 'Marked as no-show',
};

export default function DashboardPage() {
  const { restaurant, ready } = useAuthGuard();
  const [date, setDate] = useState(() => localDateStr());
  const [reservations, setReservations] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [busyStatus, setBusyStatus] = useState(null);
  const [firstLoad, setFirstLoad] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [tableFilter, setTableFilter] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewAt, setViewAt] = useState('now');
  const [dialogPreset, setDialogPreset] = useState({ time: null, tableId: null });
  const openTime = restaurant?.open_time || '11:00:00';
  const closeTime = restaurant?.close_time || '23:00:00';

  // Reset the floor's "view at" time whenever the day changes.
  useEffect(() => {
    setViewAt(date === localDateStr() ? 'now' : openTime.slice(0, 5));
  }, [date, openTime]);

  const load = useCallback(async () => {
    const { from, to } = dayRangeISO(date);
    try {
      const [res, tbl] = await Promise.all([
        api(`/api/reservations?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
        api('/api/tables'),
      ]);
      setReservations(Array.isArray(res) ? res : []);
      setTables(Array.isArray(tbl) ? tbl : []);
      setNow(new Date());
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setFirstLoad(false);
    }
  }, [date]);

  useEffect(() => {
    if (!ready) return;
    setLoading(true);
    load();
  }, [ready, load]);

  // Keep "now" moving so the floor view stays current.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);

  const isToday = date === localDateStr(now);

  // `now` is the live tick (setInterval above, every 60s) that keeps "Now" current.
  const viewOptions = useMemo(() => {
    const slots = timeSlots(openTime, closeTime, 0);
    if (!isToday) return slots.map((t) => ({ value: t, label: t }));
    const nowMin = now.getHours() * 60 + now.getMinutes();
    return [
      { value: 'now', label: `Now (${fmtTime(now)})` },
      ...slots.filter((t) => toMin(t) > nowMin).map((t) => ({ value: t, label: t })),
    ];
  }, [openTime, closeTime, isToday, now]);
  const effectiveViewAt = viewOptions.some((o) => o.value === viewAt) ? viewAt : viewOptions[0]?.value || 'now';

  const stats = useMemo(() => {
    const active = reservations.filter((r) => r.status !== 'cancelled');
    const ref = effectiveViewAt === 'now' ? now : new Date(`${date}T${effectiveViewAt}`);
    const floor = computeFloor(tables, reservations, ref, isToday);
    return {
      floor,
      bookings: active.length,
      guests: active.reduce((sum, r) => sum + (Number(r.party_size) || 0), 0),
      seated: isToday ? reservations.filter((r) => r.status === 'seated').length : 0,
      free: floor.filter((f) => f.state === 'free').length,
      totalTables: floor.length,
    };
  }, [reservations, tables, now, isToday, date, effectiveViewAt]);

  function openNewBooking() {
    setDialogPreset({ time: null, tableId: null });
    setDialogOpen(true);
  }

  function bookTable(table) {
    setDialogPreset({
      time: effectiveViewAt === 'now' ? nextHalfHour(new Date()) : effectiveViewAt,
      tableId: table.id,
    });
    setDialogOpen(true);
  }

  async function changeStatus(reservation, status) {
    setBusyId(reservation.id);
    setBusyStatus(status);
    setError('');
    try {
      await api(`/api/reservations/${reservation.id}/status`, { method: 'PATCH', body: { status } });
      setToast(STATUS_MESSAGES[status] || 'Booking updated');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
      setBusyStatus(null);
    }
  }

  function handleBooked() {
    setDialogOpen(false);
    setToast('Booking confirmed');
    load();
  }

  if (!ready) return <RestaurantLoader variant="page" label="Checking your session…" />;
  if (firstLoad) return <RestaurantLoader variant="page" label="Loading today's bookings…" restaurantName={restaurant?.name} />;

  const selectedTable = tableFilter ? tables.find((t) => t.id === tableFilter) : null;
  const longDate = fmtLongDate(date);

  return (
    <AppShell restaurant={restaurant} fullHeight>
      <Box
        sx={{
          flex: { md: 1 },
          minHeight: { md: 0 },
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 2fr) minmax(0, 3fr)' },
          gridTemplateRows: { md: 'minmax(0, 1fr)' },
          gap: 2,
        }}
      >
        <ReservationList
          reservations={reservations}
          onAction={changeStatus}
          busyId={busyId}
          busyStatus={busyStatus}
          onNewBooking={openNewBooking}
          nowMs={isToday ? now.getTime() : null}
          tableFilter={selectedTable ? { id: selectedTable.id, name: selectedTable.name } : null}
          onClearTable={() => setTableFilter(null)}
          statusFilter={statusFilter}
          onStatusFilter={setStatusFilter}
          loading={loading}
          loaderLabel={`Loading bookings for ${longDate}…`}
          restaurantName={restaurant?.name}
          dateLabel={fmtShortDate(date)}
          dateTitle={longDate}
          isToday={isToday}
          onPrevDay={() => setDate((d) => addDays(d, -1))}
          onNextDay={() => setDate((d) => addDays(d, 1))}
          onToday={() => setDate(localDateStr())}
        />

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: { md: 0 }, minWidth: 0 }}>
          <StatCards
            bookings={stats.bookings}
            guests={stats.guests}
            seated={stats.seated}
            free={stats.free}
            totalTables={stats.totalTables}
            freeLabel={effectiveViewAt === 'now' ? 'Free now' : `Free at ${effectiveViewAt}`}
            loading={loading}
          />
          {error && (
            <Alert severity="error" sx={{ flex: 'none' }} onClose={() => setError('')}>
              {error}
            </Alert>
          )}
          <Box sx={{ flex: 1, minHeight: { md: 0 }, display: 'flex', flexDirection: 'column' }}>
            <FloorPlan
              floor={stats.floor}
              isToday={isToday}
              selectedTableId={tableFilter}
              onSelectTable={setTableFilter}
              loading={loading}
              loaderLabel={`Loading floor plan for ${longDate}…`}
              viewAt={effectiveViewAt}
              viewOptions={viewOptions}
              onViewAtChange={setViewAt}
              onBookTable={bookTable}
            />
          </Box>
        </Box>
      </Box>

      <NewBookingDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onBooked={handleBooked}
        restaurant={restaurant}
        initialDate={date}
        initialTime={dialogPreset.time}
        initialTableId={dialogPreset.tableId}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3500}
        onClose={() => setToast('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert role="status" severity="success" variant="filled" onClose={() => setToast('')}>
          {toast}
        </Alert>
      </Snackbar>
    </AppShell>
  );
}
