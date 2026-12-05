import PRForm from "./PRForm";

export default async function NewPurchaseReceiptPage() {
  let initialSuppliers = [];
  let initialPOs = [];
  let initialMasterItems = [];

  try {
    const baseUrl = process.env.BACKEND_URL || 'http://127.0.0.1:8001';
    const [supRes, poRes, itemRes] = await Promise.all([
      fetch(`${baseUrl}/api/customers`, { next: { revalidate: 60 } }),
      fetch(`${baseUrl}/api/purchases`, { next: { revalidate: 60 } }),
      fetch(`${baseUrl}/api/inventory/items`, { next: { revalidate: 60 } })
    ]);

    if (supRes.ok) initialSuppliers = await supRes.json();
    if (poRes.ok) initialPOs = await poRes.json();
    if (itemRes.ok) initialMasterItems = await itemRes.json();
  } catch (error) {
    console.error("Server fetch failed, falling back to defaults.", error);
  }

  if (!initialSuppliers.length) {
    initialSuppliers = [{ id: 'Supplier-DEFAULT', name: 'Default Supplier', gstin: '', address: 'Local Walk-in', subtext: 'Default Supplier' }];
  }
  
  if (!initialMasterItems.length) {
    initialMasterItems = [{ id: 'ITEM-DEFAULT', name: 'General Item', description: 'Default General Item', price: 0, subtext: 'General Inventory' }];
  }

  return (
    <PRForm 
      initialSuppliers={initialSuppliers}
      initialPOs={initialPOs}
      initialMasterItems={initialMasterItems}
    />
  );
}
