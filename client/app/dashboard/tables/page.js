'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import TableBarIcon from '@mui/icons-material/TableBar';
import EventSeatIcon from '@mui/icons-material/EventSeat';
import ToggleOnIcon from '@mui/icons-material/ToggleOn';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import AppShell from '@/components/AppShell';
import BusyIcon from '@/components/BusyIcon';
import RestaurantLoader from '@/components/loader/RestaurantLoader';
import TableFigure from '@/components/tables/TableFigure';
import { api } from '@/lib/api';
import { useAuthGuard } from '@/lib/auth';
import { AREAS, mapServerFields, rules, validateAll } from '@/lib/validation';

const EMPTY = { name: '', seats: '4', area: 'Indoor' };
const SCHEMA = { name: rules.tableName, seats: rules.seats, area: rules.area };

function Kpi({ icon, value, label }) {
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1,
        height: 40,
        px: 1.5,
        borderRadius: '10px',
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        whiteSpace: 'nowrap',
      }}
    >
      <Box component="span" sx={{ display: 'inline-flex', color: 'primary.main', '& svg': { fontSize: 18 } }}>
        {icon}
      </Box>
      <Typography sx={{ fontWeight: 700 }}>{value}</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
    </Box>
  );
}

export default function TablesPage() {
  const { restaurant, ready } = useAuthGuard();
  const [tables, setTables] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [areaFilter, setAreaFilter] = useState('All');
  // Add / edit dialog
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null); // table being edited, or null for "Add table"
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  // Row actions
  const [busy, setBusy] = useState(null); // { id, action: 'toggle' | 'delete' }
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const list = await api('/api/tables');
      setTables(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoaded(true);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const stats = useMemo(() => {
    const byArea = Object.fromEntries(AREAS.map((a) => [a, 0]));
    for (const t of tables) if (byArea[t.area] != null) byArea[t.area] += 1;
    return {
      total: tables.length,
      seats: tables.reduce((s, t) => s + (Number(t.seats) || 0), 0),
      active: tables.filter((t) => t.is_active).length,
      byArea,
    };
  }, [tables]);

  const visible = useMemo(
    () => (areaFilter === 'All' ? tables : tables.filter((t) => t.area === areaFilter)),
    [tables, areaFilter]
  );

  function openAdd() {
    setEditing(null);
    setForm(EMPTY);
    setErrors({});
    setFormError('');
    setOpen(true);
  }

  function openEdit(table) {
    setEditing(table);
    setForm({ name: table.name, seats: String(table.seats), area: table.area || 'Indoor' });
    setErrors({});
    setFormError('');
    setOpen(true);
  }

  async function save(e) {
    e.preventDefault();
    setFormError('');
    const found = validateAll(form, SCHEMA);
    setErrors(found);
    if (Object.keys(found).length) return;
    const body = { name: form.name.trim(), seats: parseInt(form.seats, 10), area: form.area };
    setSaving(true);
    try {
      if (editing) {
        await api(`/api/tables/${editing.id}`, { method: 'PATCH', body });
        setToast(`Table ${body.name} updated`);
      } else {
        const table = await api('/api/tables', { method: 'POST', body });
        setToast(`Table ${table?.name || body.name} added`);
      }
      setOpen(false);
      await load();
    } catch (err) {
      setErrors(mapServerFields(err.fields));
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(table) {
    setError('');
    setBusy({ id: table.id, action: 'toggle' });
    try {
      await api(`/api/tables/${table.id}`, { method: 'PATCH', body: { is_active: !table.is_active } });
      setToast(`${table.name} is now ${table.is_active ? 'off' : 'available for booking'}`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    const table = confirmDelete;
    if (!table) return;
    setError('');
    setBusy({ id: table.id, action: 'delete' });
    try {
      await api(`/api/tables/${table.id}`, { method: 'DELETE' });
      setConfirmDelete(null);
      setToast(`Table ${table.name} deleted`);
      await load();
    } catch (err) {
      setConfirmDelete(null);
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  const fieldProps = (key) => ({
    value: form[key],
    onChange: (e) => {
      const value = e.target.value;
      setForm((f) => ({ ...f, [key]: value }));
      if (errors[key]) setErrors((er) => ({ ...er, [key]: SCHEMA[key](value) }));
    },
    onBlur: () => setErrors((er) => ({ ...er, [key]: SCHEMA[key](form[key]) })),
    error: Boolean(errors[key]),
    helperText: errors[key] || ' ',
  });

  if (!ready) return <RestaurantLoader variant="page" label="Checking your session…" />;
  if (!loaded) return <RestaurantLoader variant="page" label="Loading your tables…" restaurantName={restaurant?.name} />;

  const deleting = busy?.action === 'delete' && confirmDelete && busy.id === confirmDelete.id;

  return (
    <AppShell restaurant={restaurant}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography variant="h6" component="h1">
            Tables
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Your floor layout. Switch a table off to stop it being offered for new bookings.
          </Typography>
        </Box>
        <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={openAdd}>
          Add table
        </Button>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <Box role="group" aria-label="Tables summary" sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Kpi icon={<TableBarIcon />} value={stats.total} label="Total tables" />
          <Kpi icon={<EventSeatIcon />} value={stats.seats} label="Total seats" />
          <Kpi icon={<ToggleOnIcon />} value={`${stats.active}/${stats.total}`} label="Active" />
          <Kpi
            icon={<PlaceOutlinedIcon />}
            value=""
            label={`Indoor ${stats.byArea.Indoor} · Outdoor ${stats.byArea.Outdoor} · Window ${stats.byArea.Window}`}
          />
        </Box>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={areaFilter}
          onChange={(_e, v) => v && setAreaFilter(v)}
          aria-label="Filter tables by area"
          sx={{ ml: { md: 'auto' }, bgcolor: 'background.paper', '& .MuiToggleButton-root': { px: 2, height: 40, textTransform: 'none' } }}
        >
          {['All', ...AREAS].map((a) => (
            <ToggleButton key={a} value={a}>
              {a}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {/* Body */}
      {refreshing && !busy && !saving ? (
        <Paper variant="outlined" sx={{ borderRadius: '12px' }}>
          <RestaurantLoader variant="section" label="Refreshing your tables…" restaurantName={restaurant?.name} />
        </Paper>
      ) : tables.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: '12px' }}>
          <Typography variant="h6" component="p">
            No tables yet
          </Typography>
          <Typography sx={{ color: 'text.secondary', mb: 2 }}>Add your first table to start taking bookings.</Typography>
          <Button variant="outlined" startIcon={<AddIcon />} onClick={openAdd}>
            Add your first table
          </Button>
        </Paper>
      ) : visible.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderRadius: '12px' }}>
          <Typography sx={{ color: 'text.secondary', mb: 1 }}>No {areaFilter.toLowerCase()} tables.</Typography>
          <Button onClick={() => setAreaFilter('All')}>Show all areas</Button>
        </Paper>
      ) : (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
          {visible.map((t) => {
            const isBusy = busy?.id === t.id;
            return (
              <Paper
                key={t.id}
                variant="outlined"
                data-active={t.is_active ? 'true' : 'false'}
                sx={{
                  borderRadius: '12px',
                  p: 2,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.5,
                  bgcolor: t.is_active ? 'background.paper' : '#f7f8fa',
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography sx={{ fontWeight: 800, fontSize: '1.125rem', color: t.is_active ? 'text.primary' : 'text.secondary' }}>
                        {t.name}
                      </Typography>
                      {!t.is_active && <Chip size="small" label="Off" variant="outlined" />}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                        {t.seats} seats
                      </Typography>
                      <Chip size="small" label={t.area} color={t.is_active ? 'primary' : 'default'} variant="outlined" />
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 0.5 }}>
                    <Tooltip title={`Edit ${t.name}`}>
                      <IconButton aria-label={`Edit ${t.name}`} onClick={() => openEdit(t)} disabled={isBusy}>
                        <EditOutlinedIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={`Delete ${t.name}`}>
                      <IconButton
                        aria-label={`Delete ${t.name}`}
                        color="error"
                        onClick={() => setConfirmDelete(t)}
                        disabled={isBusy}
                      >
                        <DeleteOutlineIcon />
                      </IconButton>
                    </Tooltip>
                  </Box>
                </Box>

                <Box sx={{ opacity: t.is_active ? 1 : 0.55 }}>
                  <TableFigure seats={t.seats} active={Boolean(t.is_active)} />
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: 1, borderColor: 'divider', pt: 1 }}>
                  <FormControlLabel
                    sx={{ m: 0 }}
                    control={
                      <Switch
                        checked={Boolean(t.is_active)}
                        onChange={() => toggleActive(t)}
                        disabled={isBusy}
                        slotProps={{ input: { 'aria-label': `Active ${t.name}` } }}
                      />
                    }
                    label={<Typography variant="body2">Available for booking</Typography>}
                  />
                  {isBusy && busy.action === 'toggle' && <BusyIcon label={`Updating ${t.name}`} />}
                </Box>
              </Paper>
            );
          })}
        </Box>
      )}

      {/* Add / edit dialog */}
      <Dialog open={open} onClose={saving ? undefined : () => setOpen(false)} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={save} noValidate>
          <DialogTitle>{editing ? 'Edit table' : 'Add table'}</DialogTitle>
          <DialogContent>
            <Stack spacing={1.5} sx={{ pt: 1 }}>
              <TextField
                label="Table name"
                required
                {...fieldProps('name')}
                slotProps={{ htmlInput: { maxLength: 40 }, inputLabel: { shrink: true } }}
                autoFocus
              />
              <TextField
                label="Seats"
                type="number"
                required
                {...fieldProps('seats')}
                slotProps={{ htmlInput: { min: 1, max: 50, step: 1 }, inputLabel: { shrink: true } }}
              />
              <TextField
                select
                label="Area"
                required
                {...fieldProps('area')}
                slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
              >
                {AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </TextField>
              {formError && <Alert severity="error">{formError}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setOpen(false)} color="inherit" disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              startIcon={saving ? <BusyIcon label="Saving table" /> : undefined}
            >
              Save table
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog
        open={Boolean(confirmDelete)}
        onClose={deleting ? undefined : () => setConfirmDelete(null)}
        maxWidth="xs"
        fullWidth
        aria-labelledby="delete-table-title"
      >
        <DialogTitle id="delete-table-title">Delete {confirmDelete?.name}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This also removes all of its bookings. This can&apos;t be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setConfirmDelete(null)} color="inherit" disabled={deleting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={remove}
            disabled={deleting}
            startIcon={deleting ? <BusyIcon label="Deleting table" /> : undefined}
          >
            Delete table
          </Button>
        </DialogActions>
      </Dialog>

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
