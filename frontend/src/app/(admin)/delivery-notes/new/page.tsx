import DNForm from "./DNForm";
import { headers } from "next/headers";

export default async function NewDeliveryNotePage() {
  let initialCustomers = [];
  let initialSalesOrders = [];
  let initialMasterItems = [];

  try {
    const baseUrl = process.env.BACKEND_URL || 'http://127.0.0.1:8001';
    const [custRes, soRes, itemRes] = await Promise.all([
      fetch(`${baseUrl}/api/customers`, { next: { revalidate: 60 } }),
      fetch(`${baseUrl}/api/sales-orders`, { next: { revalidate: 60 } }),
      fetch(`${baseUrl}/api/inventory/items`, { next: { revalidate: 60 } })
    ]);

    if (custRes.ok) initialCustomers = await custRes.json();
    if (soRes.ok) initialSalesOrders = await soRes.json();
    if (itemRes.ok) initialMasterItems = await itemRes.json();
  } catch (error) {
    console.error("Server fetch failed, falling back to defaults.", error);
  }

  if (!initialCustomers.length) {
    initialCustomers = [{ id: 'Customer-DEFAULT', name: 'Default Customer', gstin: '', address: 'Local Walk-in', subtext: 'Default Customer' }];
  }
  
  if (!initialMasterItems.length) {
    initialMasterItems = [{ id: 'ITEM-DEFAULT', name: 'General Item', description: 'Default General Item', price: 0, subtext: 'General Inventory' }];
  }

  return (
    <DNForm 
      initialCustomers={initialCustomers}
      initialSalesOrders={initialSalesOrders}
      initialMasterItems={initialMasterItems}
    />
  );
}
