import SOForm from "./SOForm";
import { headers } from "next/headers";

// This is a React Server Component. It runs completely on the server.
export default async function NewSalesOrderPage() {
  // 1. We fetch the data on the server instantly. 
  // By avoiding "use client" here, the browser doesn't have to download 
  // or parse this logic. It just receives the fully populated HTML.
  
  let initialCustomers = [];
  let initialMasterItems = [];

  try {
    // In production, you would query your DB directly here or hit your internal API
    const baseUrl = process.env.BACKEND_URL || 'http://127.0.0.1:8001';
    const [custRes, itemRes] = await Promise.all([
      fetch(`${baseUrl}/api/customers`, { next: { revalidate: 60 } }), // Or /api/Customers if separate
      fetch(`${baseUrl}/api/inventory/items`, { next: { revalidate: 60 } })
    ]);

    if (custRes.ok) initialCustomers = await custRes.json();
    if (itemRes.ok) initialMasterItems = await itemRes.json();
  } catch (error) {
    console.error("Server fetch failed, falling back to defaults.", error);
    // If backend is down, we provide defaults so the UI still renders perfectly
  }

  // Fallback defaults
  if (!initialCustomers.length) {
    initialCustomers = [{ id: 'Customer-DEFAULT', name: 'Default Customer', gstin: '', address: 'Local Walk-in', subtext: 'Default Customer' }];
  }
  
  if (!initialMasterItems.length) {
    initialMasterItems = [{ id: 'ITEM-DEFAULT', name: 'General Item', description: 'Default General Item', price: 0, subtext: 'General Inventory' }];
  }

  // 2. We pass the pre-fetched data directly into the Client Form.
  // The client form now has ZERO loading delays!
  return (
    <SOForm 
      initialCustomers={initialCustomers}
      initialMasterItems={initialMasterItems}
    />
  );
}
