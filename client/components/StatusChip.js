'use client';

import Chip from '@mui/material/Chip';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import PersonOffIcon from '@mui/icons-material/PersonOff';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import ScheduleIcon from '@mui/icons-material/Schedule';

// Status is always shown as icon + word, never colour alone.
const STATUS = {
  booked: { label: 'Booked', color: 'warning', variant: 'filled', Icon: ScheduleIcon },
  seated: { label: 'Seated', color: 'success', variant: 'filled', Icon: RestaurantIcon },
  completed: { label: 'Completed', color: 'default', variant: 'outlined', Icon: DoneAllIcon },
  cancelled: { label: 'Cancelled', color: 'error', variant: 'outlined', Icon: CancelOutlinedIcon },
  no_show: { label: 'No-show', color: 'error', variant: 'filled', Icon: PersonOffIcon },
};

export default function StatusChip({ status }) {
  const s = STATUS[status] || { label: status, color: 'default', variant: 'outlined', Icon: null };
  const Icon = s.Icon;
  return (
    <Chip
      size="small"
      label={s.label}
      color={s.color}
      variant={s.variant}
      icon={Icon ? <Icon fontSize="small" aria-hidden="true" /> : undefined}
    />
  );
}
