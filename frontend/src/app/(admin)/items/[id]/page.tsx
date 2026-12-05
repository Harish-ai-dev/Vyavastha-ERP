"use client";
import { useParams } from 'next/navigation';
import { ItemForm } from '@/components/ItemForm';

export default function EditItemPage() {
  const params = useParams();
  const id = params?.id as string;
  return <ItemForm itemId={id} isEdit={true} />;
}
