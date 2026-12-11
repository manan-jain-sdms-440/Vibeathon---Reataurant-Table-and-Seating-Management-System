'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import BusyIcon from '@/components/BusyIcon';
import { api } from '@/lib/api';
import { setSession } from '@/lib/auth';
import { mapServerFields, rules, validateAll } from '@/lib/validation';

const SCHEMA = { email: rules.email, password: rules.loginPassword };
const DEMO = { email: 'spice@demo.test', password: 'Password@123' };

export default function SignInForm() {
  const router = useRouter();
  const submitRef = useRef(null);
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const change = (key) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: SCHEMA[key](value) }));
  };
  const blur = (key) => () => setErrors((er) => ({ ...er, [key]: SCHEMA[key](form[key]) }));

  function fillDemo() {
    setForm(DEMO);
    setErrors({});
    setError('');
    submitRef.current?.focus();
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    const found = validateAll(form, SCHEMA);
    setErrors(found);
    if (Object.keys(found).length) return;
    setLoading(true);
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        auth: false,
        body: { email: form.email.trim(), password: form.password },
      });
      setSession(data);
      router.replace('/dashboard');
    } catch (err) {
      setErrors(mapServerFields(err.fields));
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <Box component="form" onSubmit={submit} noValidate>
      <Stack spacing={1.5}>
        <Box
          role="note"
          sx={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            columnGap: 1,
            px: 1.5,
            minHeight: 40,
            border: 1,
            borderColor: 'divider',
            borderRadius: '10px',
            bgcolor: 'background.default',
          }}
        >
          <InfoOutlinedIcon sx={{ fontSize: 18, color: 'primary.main' }} aria-hidden />
          <Typography variant="body2">
            Demo: <b>spice@demo.test</b> / <b>Password@123</b>
          </Typography>
          <Button type="button" variant="text" size="small" sx={{ ml: 'auto', minHeight: 40 }} onClick={fillDemo}>
            Use demo account
          </Button>
        </Box>
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={change('email')}
          onBlur={blur('email')}
          error={Boolean(errors.email)}
          helperText={errors.email || ' '}
          slotProps={{ htmlInput: { maxLength: 254 }, inputLabel: { shrink: true } }}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={form.password}
          onChange={change('password')}
          onBlur={blur('password')}
          error={Boolean(errors.password)}
          helperText={errors.password || ' '}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        {error && <Alert severity="error">{error}</Alert>}
        <Button
          ref={submitRef}
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          disabled={loading}
          startIcon={loading ? <BusyIcon label="Signing in" /> : undefined}
          sx={{ minHeight: 48 }}
        >
          Sign in
        </Button>
      </Stack>
    </Box>
  );
}
