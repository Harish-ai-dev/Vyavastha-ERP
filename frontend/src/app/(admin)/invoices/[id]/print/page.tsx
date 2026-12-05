"use client";

import React from "react";
import { useParams } from "next/navigation";
import StandalonePrintStudio from "@/components/StandalonePrintStudio";

export default function InvoicePrintPage() {
  const params = useParams();
  const id = String(params?.id || "");
  return (
    <StandalonePrintStudio
      documentId={id}
      fieldKey="SALES_INVOICE"
      backHref="/invoices"
      backLabel="Back to Invoices"
    />
  );
}
