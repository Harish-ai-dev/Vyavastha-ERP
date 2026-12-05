"use client";

import React from "react";
import { useParams } from "next/navigation";
import StandalonePrintStudio from "@/components/StandalonePrintStudio";

export default function QuotationPrintPage() {
  const params = useParams();
  const id = String(params?.id || "");
  return (
    <StandalonePrintStudio
      documentId={id}
      fieldKey="QUOTATION"
      backHref="/quotations"
      backLabel="Back to Quotations"
    />
  );
}
