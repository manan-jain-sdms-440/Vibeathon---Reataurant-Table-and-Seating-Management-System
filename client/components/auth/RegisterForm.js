'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import BusyIcon from '@/components/BusyIcon';
import { api } from '@/lib/api';
import { setSession } from '@/lib/auth';
import { mapServerFields, rules, validateAll } from '@/lib/validation';

const SCHEMA = {
  name: rules.restaurantName,
  email: rules.email,
  password: rules.registerPassword,
  phone: rules.phoneOptional,
  address: rules.address,
};

const HINTS = {
  password: '8+ characters, with a letter and a number',
};

export default function RegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', address: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fieldProps = (key) => ({
    value: form[key],
    onChange: (e) => {
      const value = e.target.value;
      setForm((f) => ({ ...f, [key]: value }));
      if (errors[key]) setErrors((er) => ({ ...er, [key]: SCHEMA[key](value) }));
    },
    onBlur: () => setErrors((er) => ({ ...er, [key]: SCHEMA[key](form[key]) })),
    error: Boolean(errors[key]),
    helperText: errors[key] || HINTS[key] || ' ',
  });
  const sp = (htmlInput) => ({ inputLabel: { shrink: true }, ...(htmlInput ? { htmlInput } : {}) });

  async function submit(e) {
    e.preventDefault();
    setError('');
    const found = validateAll(form, SCHEMA);
    setErrors(found);
    if (Object.keys(found).length) return;
    setLoading(true);
    try {
      const data = await api('/api/auth/register', {
        method: 'POST',
        auth: false,
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim() || undefined,
          address: form.address.trim() || undefined,
        },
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
        <TextField label="Restaurant name" required {...fieldProps('name')} slotProps={sp({ maxLength: 120 })} />
        <TextField label="Email" type="email" autoComplete="email" required {...fieldProps('email')} slotProps={sp({ maxLength: 254 })} />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          {...fieldProps('password')}
          slotProps={sp({ maxLength: 72 })}
        />
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
          <TextField label="Phone" type="tel" autoComplete="tel" placeholder="Optional" {...fieldProps('phone')} slotProps={sp()} />
          <TextField label="Address" placeholder="Optional" {...fieldProps('address')} slotProps={sp({ maxLength: 255 })} />
        </Box>
        {error && <Alert severity="error">{error}</Alert>}
        <Button
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          disabled={loading}
          startIcon={loading ? <BusyIcon label="Creating account" /> : undefined}
          sx={{ minHeight: 48 }}
        >
          Create account
        </Button>
      </Stack>
    </Box>
  );
}
