import PurchaseBillForm from "./PurchaseBillForm";
import { headers } from "next/headers";

// This is a React Server Component. It runs completely on the server.
export default async function NewPurchaseBillPage() {
  // 1. We fetch the data on the server instantly. 
  // By avoiding "use client" here, the browser doesn't have to download 
  // or parse this logic. It just receives the fully populated HTML.
  
  let initialVendors = [];
  let initialMasterItems = [];

  try {
    // In production, you would query your DB directly here or hit your internal API
    const baseUrl = process.env.BACKEND_URL || 'http://127.0.0.1:8001';
    const [custRes, itemRes] = await Promise.all([
      fetch(`${baseUrl}/api/customers`, { next: { revalidate: 60 } }), // Or /api/vendors if separate
      fetch(`${baseUrl}/api/inventory/items`, { next: { revalidate: 60 } })
    ]);

    if (custRes.ok) initialVendors = await custRes.json();
    if (itemRes.ok) initialMasterItems = await itemRes.json();
  } catch (error) {
    console.error("Server fetch failed, falling back to defaults.", error);
    // If backend is down, we provide defaults so the UI still renders perfectly
  }

  // 2. We pass the pre-fetched data directly into the Client Form.
  // The client form now has ZERO loading delays!
  return (
    <PurchaseBillForm 
      initialVendors={initialVendors}
      initialMasterItems={initialMasterItems}
    />
  );
}
