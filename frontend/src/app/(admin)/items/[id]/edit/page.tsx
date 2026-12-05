"use client";

import { useParams } from "next/navigation";
import { ItemForm } from "@/components/ItemForm";

export default function EditItemDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  return <ItemForm itemId={id} isEdit={true} />;
}
