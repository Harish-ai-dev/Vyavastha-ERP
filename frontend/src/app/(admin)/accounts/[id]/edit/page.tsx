"use client";
import { useParams } from 'next/navigation';
import { AccountForm } from '@/components/AccountForm';

export default function EditAccountPage() {
  const params = useParams();
  const id = params?.id as string | undefined;

  return <AccountForm accountId={id} isEdit={true} />;
}
