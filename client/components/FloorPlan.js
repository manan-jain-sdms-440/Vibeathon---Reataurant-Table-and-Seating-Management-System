'use client';

import { useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Paper from '@mui/material/Paper';
import ScheduleIcon from '@mui/icons-material/Schedule';
import CheckIcon from '@mui/icons-material/Check';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import TableRestaurantOutlinedIcon from '@mui/icons-material/TableRestaurantOutlined';
import ParkOutlinedIcon from '@mui/icons-material/ParkOutlined';
import ChairOutlinedIcon from '@mui/icons-material/ChairOutlined';
import RestaurantLoader from '@/components/loader/RestaurantLoader';
import { FLOOR_COLORS, paneSx, paneHeaderSx } from '@/components/FloorView';

const AREAS = ['All', 'Indoor', 'Outdoor', 'Window'];
// Wide tables span two grid columns only when their zone is at least 600px wide.
const WIDE_PANE = '@container (min-width: 600px)';
// Zones sit two-up once the floor canvas is at least 760px wide.
const ZONES_2UP = '@container floor (min-width: 760px)';

/** Architect-style area zones, in display order. Tables with any other area fall into "Other". */
const ZONES = [
  { key: 'window', label: 'Window', Icon: WbSunnyOutlinedIcon, tint: '#eef6fb', line: 'rgba(56,120,160,0.35)', ink: '#2f5f7a' },
  { key: 'indoor', label: 'Indoor', Icon: TableRestaurantOutlinedIcon, tint: '#f7f3ee', line: 'rgba(140,110,80,0.35)', ink: '#6b5440' },
  { key: 'outdoor', label: 'Outdoor', Icon: ParkOutlinedIcon, tint: '#eef5ef', line: 'rgba(70,130,85,0.35)', ink: '#3f6b4a' },
  { key: 'other', label: 'Other', Icon: ChairOutlinedIcon, tint: '#f3f4f6', line: 'rgba(100,116,139,0.35)', ink: '#475569' },
];
const zoneKey = (area) => {
  const a = String(area || '').toLowerCase();
  return ZONES.some((z) => z.key === a) ? a : 'other';
};

function tableSize(seats) {
  if (seats <= 2) return { width: 64, height: 52 };
  if (seats <= 4) return { width: 84, height: 60 };
  return { width: '100%', maxWidth: 150, height: 60 };
}

// Darkens a colour for the visible "thickness" edge of a raised block.
const darker = (color, amount = 28) => `color-mix(in srgb, ${color} ${100 - amount}%, #0f172a)`;

const CHAIR_GAP = '6px'; // between chairs, and between chairs and the table edge
const DEPTH = 6; // visible thickness of a table block
const FIGURE_H = 11 + 6 + 60 + DEPTH + 6 + 11; // chairs + table area, identical for every tile

const BACK_SIDE = { top: 'borderTopWidth', bottom: 'borderBottomWidth', left: 'borderLeftWidth', right: 'borderRightWidth' };

/** A seat with a 3px backrest on the side away from the table (`back`). */
function Chair({ filled, color, back = 'top' }) {
  const vertical = back === 'left' || back === 'right';
  const backColor = filled ? darker(color, 30) : '#c3cccb';
  return (
    <Box
      component="span"
      sx={{
        display: 'block',
        boxSizing: 'border-box',
        width: vertical ? 11 : 16,
        height: vertical ? 16 : 11,
        flex: 'none',
        borderRadius: '4px',
        bgcolor: filled ? color : '#e7ecec',
        border: '1px solid',
        borderColor: filled ? darker(color, 12) : '#c3cccb',
        [BACK_SIDE[back]]: '3px',
        [`border${back[0].toUpperCase()}${back.slice(1)}Color`]: backColor,
      }}
    />
  );
}

function ChairRow({ count, offset, guests, color, back }) {
  return (
    <Box component="span" sx={{ display: 'flex', justifyContent: 'center', gap: CHAIR_GAP, minHeight: 11 }}>
      {Array.from({ length: count }, (_, i) => (
        <Chair key={i} back={back} filled={offset + i < guests} color={color} />
      ))}
    </Box>
  );
}

function PlanTable({ table, state, text, reservation, selected, onSelect, onBook }) {
  const c = FLOOR_COLORS[state] || FLOOR_COLORS.free;
  const seats = Number(table.seats) || 0;
  const isFree = state === 'free';
  const guests = !isFree && reservation ? Math.min(Number(reservation.party_size) || 0, seats) : 0;
  const wide = seats >= 6;
  const descId = `floor-plan-${table.id}-desc`;
  const top = seats <= 2 ? 0 : Math.ceil(seats / 2);
  const bottom = seats <= 2 ? 0 : seats - top;
  const edge = darker(c.border);
  const restShadow = `0 ${DEPTH}px 0 ${edge}, 0 16px 22px rgba(15,23,42,.18)`;
  const liftShadow = `0 ${DEPTH}px 0 ${edge}, 0 24px 30px rgba(15,23,42,.24)`;
  const size = tableSize(seats);
  // Caption cap: the table unit's width + 24px, but never so narrow that a time range is cut.
  const unitW = seats <= 2 ? size.width + 2 * (11 + 6) : wide ? size.maxWidth : size.width;
  const captionMax = Math.max(unitW + 24, 140);
  const party = Number(reservation?.party_size) || 0;

  const tableBox = (
    <Box
      component="span"
      className="plan-table-top"
      sx={{
        ...size,
        flex: wide ? '1 1 auto' : 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '10px',
        bgcolor: c.bg,
        backgroundImage: `linear-gradient(160deg, color-mix(in srgb, ${c.bg} 40%, #fff) 0%, ${c.bg} 55%, color-mix(in srgb, ${c.bg} 85%, ${c.border}) 100%)`,
        border: '2px solid',
        borderColor: c.border,
        color: c.text,
        boxShadow: selected ? liftShadow : restShadow,
        transform: selected ? 'translateY(-4px)' : 'none',
        transition: 'transform 150ms ease, box-shadow 150ms ease',
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      <Typography component="span" sx={{ fontWeight: 800, fontSize: '0.95rem', lineHeight: 1.1 }}>
        {table.name}
      </Typography>
      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25 }}>
        <PersonOutlineIcon aria-hidden="true" sx={{ fontSize: 14 }} />
        <Typography component="span" variant="caption" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
          {seats}
        </Typography>
      </Box>
    </Box>
  );

  const name = `${table.name} table for ${table.seats}, ${table.area || 'no area'}${isFree ? ', free – click to book' : ''}`;
  const button = (
    <ButtonBase
      data-state={state}
      aria-pressed={selected}
      // Never "T1," (reserved for the New booking dialog's table cards).
      aria-label={name}
      aria-describedby={descId}
      title={isFree ? undefined : selected ? 'Show all tables' : `Show bookings for ${table.name}`}
      onClick={() => (isFree ? onBook?.(table) : onSelect?.(selected ? null : table.id))}
      sx={{
        position: 'relative',
        gridColumn: 'auto',
        ...(wide ? { [WIDE_PANE]: { gridColumn: 'span 2' } } : {}),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 0.5,
        p: 1,
        minWidth: 0,
        borderRadius: '12px',
        bgcolor: selected ? 'background.paper' : 'transparent',
        outline: '2px solid',
        outlineColor: selected ? 'primary.main' : 'transparent',
        transition: 'background-color 120ms, outline-color 120ms',
        '&:hover': { bgcolor: 'background.paper' },
        '&.Mui-focusVisible': {
          outline: '3px solid',
          outlineColor: 'primary.main',
          outlineOffset: 2,
          bgcolor: 'background.paper',
        },
        '& .book-hint': { opacity: 0, transition: 'opacity 120ms' },
        '&:hover .book-hint, &.Mui-focusVisible .book-hint': { opacity: 1 },
        '&:hover .plan-table-top, &.Mui-focusVisible .plan-table-top': {
          transform: 'translateY(-4px)',
          boxShadow: liftShadow,
        },
        '@media (prefers-reduced-motion: reduce)': {
          transition: 'none',
          '& .book-hint': { transition: 'none' },
          '&:hover .plan-table-top, &.Mui-focusVisible .plan-table-top': {
            transform: selected ? 'translateY(-4px)' : 'none',
          },
        },
      }}
    >
      <Box component="span" sx={{ height: FIGURE_H, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
        {seats <= 2 ? (
          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: CHAIR_GAP, pb: `${DEPTH}px` }}>
            <Chair back="left" filled={guests > 0} color={c.rail} />
            {tableBox}
            <Chair back="right" filled={guests > 1} color={c.rail} />
          </Box>
        ) : (
          <Box
            component="span"
            sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: CHAIR_GAP, width: wide ? '100%' : 'auto' }}
          >
            <ChairRow count={top} offset={0} guests={guests} color={c.rail} back="top" />
            <Box component="span" sx={{ display: 'flex', justifyContent: 'center', width: '100%', mb: `${DEPTH}px` }}>
              {tableBox}
            </Box>
            <ChairRow count={bottom} offset={top} guests={guests} color={c.rail} back="bottom" />
          </Box>
        )}
      </Box>
      <Box
        component="span"
        id={descId}
        sx={{
          display: 'block',
          boxSizing: 'border-box',
          width: '100%',
          maxWidth: captionMax,
          minWidth: 0,
          minHeight: 38, // always two lines, so every tile in a row lines up
          px: 0.75,
          py: '2px',
          borderRadius: '6px',
          bgcolor: 'rgba(255,255,255,0.7)',
          textAlign: 'center',
        }}
      >
        <Box component="span" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', minWidth: 0, height: 18 }}>
          <Box component="span" aria-hidden="true" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: c.rail, flex: 'none' }} />
          <Typography component="span" noWrap sx={{ fontSize: '0.75rem', fontWeight: 700, color: c.text, lineHeight: '18px', minWidth: 0 }}>
            {text || c.label}
          </Typography>
        </Box>
        {!isFree && reservation && (
          <Typography component="span" noWrap sx={{ display: 'block', fontSize: '0.7rem', color: 'text.secondary', lineHeight: '16px' }}>
            {reservation.guest_name} · {party} {party === 1 ? 'guest' : 'guests'}
          </Typography>
        )}
      </Box>
      {isFree && (
        <Box
          component="span"
          className="book-hint"
          aria-hidden="true"
          sx={{
            position: 'absolute',
            top: 4,
            right: 4,
            px: 0.5,
            borderRadius: 1,
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            fontSize: '0.65rem',
            fontWeight: 700,
            lineHeight: '16px',
          }}
        >
          + Book
        </Box>
      )}
    </ButtonBase>
  );
  return isFree ? <Tooltip title={`Book ${table.name} at this time`}>{button}</Tooltip> : button;
}

/** Designed time dropdown: a pill button that opens a styled menu of "Now" + 30-minute slots. */
function TimeMenu({ viewAt, viewOptions, onChange }) {
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);
  const current = viewOptions.find((o) => o.value === viewAt) || viewOptions[0];
  const pick = (value) => {
    setAnchorEl(null);
    if (value !== viewAt) onChange?.(value);
  };
  return (
    <>
      <Button
        id="floor-time-button"
        aria-label={`Showing floor at ${current?.label || ''}`}
        aria-haspopup="true"
        aria-controls={open ? 'floor-time-menu' : undefined}
        aria-expanded={open ? 'true' : undefined}
        onClick={(e) => setAnchorEl(e.currentTarget)}
        variant="contained"
        disableElevation
        startIcon={<ScheduleIcon />}
        endIcon={<KeyboardArrowDownIcon sx={{ transition: 'transform .2s', transform: open ? 'rotate(180deg)' : 'none' }} />}
        sx={{ borderRadius: 999, px: 1.75, height: 36, textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
      >
        <Box component="span" sx={{ fontWeight: 500, opacity: 0.85, mr: 0.75 }}>
          Showing
        </Box>
        {current?.label}
      </Button>
      <Menu
        id="floor-time-menu"
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: { sx: { mt: 1, minWidth: 220, maxHeight: 340, borderRadius: 2.5, boxShadow: '0 12px 32px rgba(15,23,42,0.14)', border: 1, borderColor: 'divider' } },
          list: { 'aria-labelledby': 'floor-time-button', dense: true },
        }}
      >
        <Typography variant="overline" sx={{ px: 2, pt: 0.5, display: 'block', color: 'text.secondary', lineHeight: 2 }}>
          Show the floor at
        </Typography>
        {viewOptions.map((o, i) => {
          const selected = o.value === viewAt;
          return [
            i === 1 && viewOptions[0]?.value === 'now' ? <Divider key="div" sx={{ my: 0.5 }} /> : null,
            <MenuItem
              key={o.value}
              selected={selected}
              onClick={() => pick(o.value)}
              sx={{ mx: 0.75, borderRadius: 1.5, fontWeight: selected ? 700 : 500, gap: 1.5, justifyContent: 'space-between' }}
            >
              <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                {o.value === 'now' && (
                  <Box component="span" aria-hidden="true" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main', boxShadow: '0 0 0 3px rgba(22,163,74,0.18)' }} />
                )}
                {o.label}
              </Box>
              {selected && <CheckIcon fontSize="small" color="primary" />}
            </MenuItem>,
          ];
        })}
      </Menu>
    </>
  );
}

export default function FloorPlan({
  floor,
  isToday,
  selectedTableId = null,
  onSelectTable,
  loading = false,
  loaderLabel,
  viewAt = 'now',
  viewOptions = [],
  onViewAtChange,
  onBookTable,
}) {
  const [area, setArea] = useState('All');
  const items = floor || [];
  const shown =
    area === 'All' ? items : items.filter((f) => String(f.table.area || '').toLowerCase() === area.toLowerCase());
  const zones = ZONES.map((z) => ({ ...z, tables: shown.filter((f) => zoneKey(f.table.area) === z.key) })).filter(
    (z) => z.tables.length > 0
  );
  const hint = isToday
    ? 'Click a free table to book it. Click a reserved or seated table to show only its bookings.'
    : 'Click a free table to book it. Click a reserved table to show only its bookings.';

  return (
    <Paper variant="outlined" component="section" aria-labelledby="floor-title" sx={paneSx}>
      <Box sx={{ ...paneHeaderSx, pt: 1.25, pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography id="floor-title" variant="subtitle1" component="h2">
              Floor plan
            </Typography>
            <Tooltip title={hint}>
              <InfoOutlinedIcon aria-label={hint} role="img" sx={{ fontSize: 18, color: 'text.secondary' }} />
            </Tooltip>
          </Box>
          {viewOptions.length > 0 && (
            <TimeMenu viewAt={viewAt} viewOptions={viewOptions} onChange={onViewAtChange} />
          )}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mt: 1.25 }}>
          <ToggleButtonGroup exclusive size="small" value={area} onChange={(_, v) => v && setArea(v)} aria-label="Filter tables by area">
            {AREAS.map((a) => (
              <ToggleButton key={a} value={a} sx={{ textTransform: 'none', fontWeight: 600, px: 1.5, py: 0.375 }}>
                {a}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Box component="ul" aria-label="Legend" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
            {['free', 'booked', 'seated'].map((key) => {
              const c = FLOOR_COLORS[key];
              return (
                <Box
                  component="li"
                  key={key}
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 1.25, py: 0.375, borderRadius: 999, bgcolor: c.bg, border: 1, borderColor: c.border }}
                >
                  <Box component="span" aria-hidden="true" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: c.rail, flex: 'none' }} />
                  <Typography variant="caption" sx={{ color: c.text, fontWeight: 600 }}>
                    {c.label}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>

      <Box sx={{ flex: 1, minHeight: { md: 0 }, display: 'flex', flexDirection: 'column', p: 1.5 }}>
        <Box
          sx={{
            flex: 1,
            minHeight: { xs: 200, md: 0 },
            overflow: { md: 'auto' },
            container: 'floor / inline-size',
            // The floor: a smooth, matte, warm-neutral surface.
            backgroundColor: '#f3f1ed',
            backgroundImage: 'radial-gradient(ellipse at top, #fbfaf8 0%, #f3f1ed 100%)',
            boxShadow: 'inset 0 0 0 1px rgba(15,23,42,0.06), inset 0 8px 24px rgba(15,23,42,0.04)',
            borderRadius: '16px',
            p: 1.5,
          }}
        >
          {loading ? (
            // Visual only: the Bookings pane carries the accessible progressbar, so tests see one.
            <Box aria-hidden="true" sx={{ height: '100%', minHeight: 200, display: 'grid', placeItems: 'center' }}>
              <RestaurantLoader variant="section" label={loaderLabel || 'Loading floor plan…'} />
            </Box>
          ) : shown.length === 0 ? (
            <Box sx={{ p: 3, textAlign: 'center', color: 'text.secondary' }}>
              <Typography variant="body2">
                {items.length === 0 ? 'No active tables yet. Add tables on the Tables page.' : `No tables in ${area}.`}
              </Typography>
            </Box>
          ) : (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: '1fr',
                gap: 1.5,
                alignItems: 'start',
                [ZONES_2UP]: { gridTemplateColumns: zones.length > 1 ? '1fr 1fr' : '1fr' },
              }}
            >
              {zones.map(({ key, label, Icon, tint, line, ink, tables }) => (
                <Box
                  key={key}
                  data-zone={key}
                  sx={{
                    minWidth: 0,
                    containerType: 'inline-size',
                    bgcolor: tint,
                    border: '1px dashed',
                    borderColor: line,
                    borderRadius: '12px',
                    px: 1.25,
                    pt: 1,
                    pb: 1.25,
                    // An odd last zone spans the full row when zones sit two-up.
                    [ZONES_2UP]: { '&:last-of-type:nth-of-type(odd)': { gridColumn: '1 / -1' } },
                  }}
                >
                  <Typography
                    variant="overline"
                    component="div"
                    sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: ink, fontWeight: 700, fontSize: '0.68rem', letterSpacing: '0.08em', lineHeight: '20px', mb: 0.75 }}
                  >
                    <Icon aria-hidden="true" sx={{ fontSize: 16 }} />
                    {label}
                  </Typography>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                      gap: 1.5,
                      alignContent: 'start',
                      alignItems: 'stretch',
                    }}
                  >
                    {tables.map((f) => (
                      <PlanTable
                        key={f.table.id}
                        {...f}
                        selected={selectedTableId === f.table.id}
                        onSelect={onSelectTable}
                        onBook={onBookTable}
                      />
                    ))}
                  </Box>
                </Box>
              ))}
            </Box>
          )}
        </Box>
      </Box>
    </Paper>
  );
}
