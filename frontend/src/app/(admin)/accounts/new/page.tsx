"use client";
import { useParams } from 'next/navigation';
import { AccountForm } from '@/components/AccountForm';

export default function AccountFormPage() {
  const params = useParams();
  const id = params?.id as string | undefined;
  const isEdit = !!id;

  return <AccountForm accountId={id} isEdit={isEdit} />;
}
