import SQForm from "./SQForm";

export default async function NewSupplierQuotationPage() {
  let initialSuppliers = [];

  try {
    const baseUrl = process.env.BACKEND_URL || 'http://127.0.0.1:8001';
    const [supRes] = await Promise.all([
      fetch(`${baseUrl}/api/customers`, { next: { revalidate: 60 } }) // Using customers API since vendors are stored in AccountMaster
    ]);

    if (supRes.ok) initialSuppliers = await supRes.json();
  } catch (error) {
    console.error("Server fetch failed.", error);
  }

  if (!initialSuppliers.length) {
    initialSuppliers = [{ id: 'Supplier-DEFAULT', name: 'Default Supplier', gstin: '', address: 'Local Walk-in', subtext: 'Default Supplier' }];
  }
  
  return (
    <SQForm 
      initialSuppliers={initialSuppliers}
    />
  );
}
