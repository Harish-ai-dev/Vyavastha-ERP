import { FormRatingBadge } from '@/components/FormRatingBadge';

export default async function TenderDocumentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <div className="p-8">
      <div className="flex items-center justify-between gap-4 mb-2">
        <h1 className="text-2xl font-bold text-white">Tender Documents</h1>
        <FormRatingBadge context="tender" />
      </div>
      <p className="text-slate-400">Documents for Tender ID: {id}</p>
    </div>
  );
}
