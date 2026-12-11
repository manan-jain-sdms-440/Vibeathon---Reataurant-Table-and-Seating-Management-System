import { redirect } from 'next/navigation';

// next.config.mjs also redirects "/" to "/home"; this is the fallback.
export default function RootPage() {
  redirect('/home');
}
