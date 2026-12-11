'use client';

import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import AppShell from '@/components/AppShell';
import BusyIcon from '@/components/BusyIcon';
import RestaurantLoader from '@/components/loader/RestaurantLoader';
import { api } from '@/lib/api';
import { useAuthGuard } from '@/lib/auth';
import { mapServerFields, rules, validateAll } from '@/lib/validation';

const AREAS = ['Indoor', 'Outdoor', 'Window'];
const EMPTY = { name: '', seats: '4', area: 'Indoor' };
const SCHEMA = { name: rules.tableName, seats: rules.seats, area: rules.area };

export default function TablesPage() {
  const { restaurant, ready } = useAuthGuard();
  const [tables, setTables] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(null); // { id, action: 'toggle' | 'delete' }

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

  function openDialog() {
    setForm(EMPTY);
    setFormError('');
    setErrors({});
    setOpen(true);
  }

  async function save(e) {
    e.preventDefault();
    setFormError('');
    const found = validateAll(form, SCHEMA);
    setErrors(found);
    if (Object.keys(found).length) return;
    const seats = parseInt(form.seats, 10);
    setSaving(true);
    try {
      const table = await api('/api/tables', {
        method: 'POST',
        body: { name: form.name.trim(), seats, area: form.area },
      });
      setOpen(false);
      setToast(`Table ${table?.name || form.name.trim()} added`);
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
      setToast(`${table.name} is now ${table.is_active ? 'out of use' : 'in use'}`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  async function remove(table) {
    setError('');
    setBusy({ id: table.id, action: 'delete' });
    try {
      await api(`/api/tables/${table.id}`, { method: 'DELETE' });
      setToast(`Table ${table.name} deleted`);
      await load();
    } catch (err) {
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

  return (
    <AppShell restaurant={restaurant}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Box>
          <Typography variant="h5" component="h1">
            Tables
          </Typography>
          <Typography sx={{ color: 'text.secondary' }}>
            Switch a table off to stop it being offered for new bookings.
          </Typography>
        </Box>
        <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={openDialog}>
          Add table
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {refreshing && !busy ? (
        <RestaurantLoader variant="section" label="Refreshing your tables…" restaurantName={restaurant?.name} />
      ) : tables.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 6, textAlign: 'center' }}>
          <Typography variant="h6" component="p">
            No tables yet
          </Typography>
          <Typography sx={{ color: 'text.secondary' }}>Add your first table to start taking bookings.</Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table aria-label="Tables">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Seats</TableCell>
                <TableCell>Area</TableCell>
                <TableCell>Active</TableCell>
                <TableCell align="right">Delete</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {tables.map((t) => (
                <TableRow key={t.id} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{t.name}</TableCell>
                  <TableCell>{t.seats}</TableCell>
                  <TableCell>{t.area}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                      <Switch
                        checked={Boolean(t.is_active)}
                        onChange={() => toggleActive(t)}
                        disabled={busy?.id === t.id}
                        slotProps={{ input: { 'aria-label': `Active ${t.name}` } }}
                      />
                      {busy?.id === t.id && busy.action === 'toggle' && <BusyIcon label={`Updating ${t.name}`} />}
                    </Box>
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title={`Delete ${t.name}`}>
                      <span>
                        <IconButton
                          aria-label={`Delete ${t.name}`}
                          color="error"
                          onClick={() => remove(t)}
                          disabled={busy?.id === t.id}
                        >
                          {busy?.id === t.id && busy.action === 'delete' ? (
                            <BusyIcon label={`Deleting ${t.name}`} />
                          ) : (
                            <DeleteOutlineIcon />
                          )}
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={open} onClose={saving ? undefined : () => setOpen(false)} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={save} noValidate>
          <DialogTitle>Add table</DialogTitle>
          <DialogContent>
            <Stack spacing={2.25} sx={{ pt: 1 }}>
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
