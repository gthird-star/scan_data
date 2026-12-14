import { redirect } from 'next/navigation';

export default function ExportRedirectPage() {
  redirect('/admin/records');
}
