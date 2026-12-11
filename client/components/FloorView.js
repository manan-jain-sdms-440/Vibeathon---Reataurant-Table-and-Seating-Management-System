'use client';

import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import ScheduleIcon from '@mui/icons-material/Schedule';
import RestaurantLoader from '@/components/loader/RestaurantLoader';
import { fmtTime } from '@/lib/time';

export const FLOOR_COLORS = {
  seated: { bg: '#dcfce7', border: '#16a34a', rail: '#15803d', text: '#166534', label: 'Seated', Icon: RestaurantIcon },
  booked: { bg: '#fef3c7', border: '#d97706', rail: '#b45309', text: '#92400e', label: 'Reserved', Icon: ScheduleIcon },
  free: { bg: '#eef5f4', border: '#9cc5c0', rail: '#5f8f8a', text: '#2f5f5a', label: 'Free', Icon: CheckCircleOutlineIcon },
};

/** Shared pane chrome for the dashboard split (used by FloorView and BookingsTable). */
export const paneSx = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: { md: 0 },
  minWidth: 0,
  overflow: { md: 'hidden' },
};
export const paneHeaderSx = { flex: 'none', px: 2, pt: 2, pb: 1.5, borderBottom: 1, borderColor: 'divider' };

/**
 * Works out each active table's state AT the moment `ref` (a Date).
 * Only 'booked' and 'seated' reservations occupy a table; completed, cancelled and no_show never do.
 */
/** Minutes before a booking starts during which its table is held and cannot be booked. */
export const HOLD_MINUTES = 15;

export function computeFloor(tables, reservations, ref, isToday) {
  const refMs = ref.getTime();
  const ms = (v) => new Date(v).getTime();
  const active = (r) => r.status === 'booked' || r.status === 'seated';
  const overlaps = (r) => ms(r.starts_at) <= refMs && refMs < ms(r.ends_at);
  return tables
    .filter((t) => t.is_active !== false)
    .map((t) => {
      const mine = reservations.filter((r) => r.table_id === t.id && active(r));
      const seated = mine.find((r) => r.status === 'seated' && overlaps(r));
      if (seated) {
        const until = fmtTime(seated.ends_at);
        return { table: t, state: 'seated', reservation: seated, detail: `until ${until}`, text: `Seated · until ${until}` };
      }
      const booked = mine.find((r) => r.status === 'booked' && overlaps(r));
      if (booked) {
        const range = `${fmtTime(booked.starts_at)}–${fmtTime(booked.ends_at)}`;
        return { table: t, state: 'booked', busyNow: true, reservation: booked, detail: range, text: `Reserved ${range}` };
      }
      const next = mine
        .filter((r) => ms(r.starts_at) > refMs)
        .sort((a, b) => ms(a.starts_at) - ms(b.starts_at))[0] || null;
      const at = next ? fmtTime(next.starts_at) : '';
      // Hold window: from HOLD_MINUTES before a booking starts, the table is kept for that guest
      // and can no longer be offered (e.g. booking at 17:30 -> held from 17:15).
      if (next && ms(next.starts_at) - refMs <= HOLD_MINUTES * 60 * 1000) {
        return {
          table: t,
          state: 'booked',
          busyNow: false,
          held: true,
          reservation: next,
          detail: `held for ${at}`,
          text: `Held for ${at} arrival`,
        };
      }
      return {
        table: t,
        state: 'free',
        reservation: null,
        next,
        detail: next ? `next at ${at}` : '',
        text: next ? `Free · next at ${at}` : 'Free',
      };
    });
}

function Tile({ table, state, detail, reservation, selected, onSelect }) {
  const c = FLOOR_COLORS[state];
  const Icon = c.Icon;
  const descId = `floor-tile-${table.id}-desc`;
  const guest = reservation ? `${reservation.guest_name}, ${reservation.party_size} guests` : '';
  return (
    <ButtonBase
      data-state={state}
      aria-pressed={selected}
      // Name starts with the table name but never "T1," (that pattern is reserved for the
      // New booking dialog's table cards) and avoids action words like "Seat".
      aria-label={`${table.name} table for ${table.seats}, ${table.area || 'no area'}`}
      aria-describedby={descId}
      title={selected ? 'Show all tables' : `Show bookings for ${table.name}`}
      onClick={() => onSelect?.(selected ? null : table.id)}
      sx={{
        height: 128,
        width: '100%',
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        justifyContent: 'flex-start',
        textAlign: 'left',
        py: 1.5,
        pl: 2,
        pr: 1.5,
        borderRadius: '10px',
        border: '1px solid',
        borderColor: selected ? 'primary.main' : 'divider',
        bgcolor: c.bg,
        boxShadow: selected ? `inset 4px 0 0 ${c.rail}, inset 0 0 0 2px #0f766e` : `inset 4px 0 0 ${c.rail}`,
        transition: 'border-color 120ms, box-shadow 120ms',
        '&:hover': { borderColor: selected ? 'primary.main' : c.rail },
      }}
    >
      <Box component="span" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography component="span" sx={{ fontWeight: 800, fontSize: '1.125rem', lineHeight: 1.2, color: c.text }} noWrap>
          {table.name}
        </Typography>
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: c.text, flexShrink: 0 }}>
          {selected && <FilterAltIcon aria-hidden="true" sx={{ fontSize: 16, color: 'primary.main' }} />}
          <PersonOutlineIcon aria-hidden="true" sx={{ fontSize: 18 }} />
          <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
            {table.seats}
          </Typography>
        </Box>
      </Box>
      <Typography component="span" variant="body2" sx={{ display: 'block', color: 'text.secondary' }} noWrap>
        {table.area || ' '}
      </Typography>
      <Box component="span" sx={{ flexGrow: 1 }} />
      <Box component="span" id={descId} sx={{ display: 'block', minWidth: 0, color: c.text }}>
        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Icon aria-hidden="true" sx={{ fontSize: 20, flexShrink: 0 }} />
          <Typography component="span" variant="body2" sx={{ fontWeight: 700 }} noWrap>
            {c.label}
            {detail ? ` ${detail}` : ''}
          </Typography>
        </Box>
        <Typography component="span" variant="body2" sx={{ display: 'block', minHeight: 20 }} noWrap>
          {guest || ' '}
        </Typography>
      </Box>
    </ButtonBase>
  );
}

export default function FloorView({ floor, isToday, selectedTableId = null, onSelectTable, loading = false, loaderLabel }) {
  return (
    <Paper variant="outlined" component="section" aria-labelledby="floor-title" sx={paneSx}>
      <Box sx={paneHeaderSx}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', minHeight: 40 }}>
          <Typography id="floor-title" variant="subtitle1" component="h2">
            Floor plan
          </Typography>
          <Box component="ul" aria-label="Legend" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {Object.entries(FLOOR_COLORS).map(([key, c]) => {
              const Icon = c.Icon;
              return (
                <Box component="li" key={key} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Icon aria-hidden="true" sx={{ fontSize: 18, color: c.rail }} />
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {c.label}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
          {isToday
            ? 'Select a table to show only its bookings.'
            : "Showing each table's first booking. Live seating shows for today only."}
        </Typography>
      </Box>

      <Box sx={{ flex: 1, minHeight: { md: 0 }, overflow: { md: 'auto' }, p: 2 }}>
        {loading ? (
          // Visual only: the Bookings pane carries the accessible progressbar, so tests see one.
          <Box aria-hidden="true" sx={{ height: '100%', minHeight: 200, display: 'grid', placeItems: 'center' }}>
            <RestaurantLoader variant="section" label={loaderLabel || 'Loading floor plan…'} />
          </Box>
        ) : floor.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center', color: 'text.secondary' }}>
            <Typography variant="body2">No active tables yet. Add tables on the Tables page.</Typography>
          </Box>
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(auto-fill, minmax(120px, 1fr))', sm: 'repeat(auto-fill, minmax(180px, 1fr))' },
              gridAutoRows: '128px',
              gap: 1.5,
            }}
          >
            {floor.map((f) => (
              <Tile
                key={f.table.id}
                {...f}
                selected={selectedTableId === f.table.id}
                onSelect={onSelectTable}
              />
            ))}
          </Box>
        )}
      </Box>
    </Paper>
  );
}
