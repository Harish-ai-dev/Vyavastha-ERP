"use client";

import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// When accessed via /quotations/[id], redirect to editor with the id as a search param
// This permanently fixes the 404 by delegating to the canonical editor URL
export default function EditQuotationPage() {
  const params = useParams();
  const router = useRouter();

  useEffect(() => {
    const id = params?.id;
    if (id) {
      router.replace(`/quotations/editor?id=${id}`);
    } else {
      router.replace('/quotations/editor');
    }
  }, [params, router]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#0f172a', color: '#fff', fontSize: '16px' }}>
      Loading quotation editor...
    </div>
  );
}
