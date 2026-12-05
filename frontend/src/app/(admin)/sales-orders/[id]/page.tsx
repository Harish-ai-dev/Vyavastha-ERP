import NewSalesOrderPage from "../new/page";

export const metadata = {
  title: "Edit Sales Order — Vyavastha ERP",
  description: "Modify saved sales order terms, items, logistics, and pricing.",
};

export default async function EditSalesOrderPage() {
  return <NewSalesOrderPage />;
}
