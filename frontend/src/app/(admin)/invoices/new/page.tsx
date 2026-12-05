import InvoiceForm from "./InvoiceForm";

export default async function NewInvoicePage() {
  let initialCustomers = [];
  let initialMasterItems = [];

  try {
    const baseUrl = process.env.BACKEND_URL || 'http://127.0.0.1:8001';
    const [custRes, itemRes] = await Promise.all([
      fetch(`${baseUrl}/api/customers`, { next: { revalidate: 60 } }),
      fetch(`${baseUrl}/api/products`, { next: { revalidate: 60 } })
    ]);

    if (custRes.ok) initialCustomers = await custRes.json();
    if (itemRes.ok) initialMasterItems = await itemRes.json();
  } catch (error) {
    console.error("Server fetch failed, falling back to defaults.", error);
  }

  // Fallback defaults
  if (!initialCustomers.length) {
    initialCustomers = [{ id: 'CUST-CASH', name: 'CASH', gstin: '', address: 'Local Walk-in', subtext: 'Default Walk-in Customer' }];
  }
  
  if (!initialMasterItems.length) {
    initialMasterItems = [{ id: 'ITEM-DEFAULT', name: 'General Item', description: 'Default General Item', price: 0, subtext: 'General Inventory' }];
  }

  return (
    <InvoiceForm 
      initialCustomers={initialCustomers}
      initialMasterItems={initialMasterItems}
    />
  );
}
