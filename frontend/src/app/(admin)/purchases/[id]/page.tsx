import NewPurchaseBillPage from "../new/page";

export const metadata = {
  title: "Edit Purchase Bill — Vyavastha ERP",
  description: "Modify saved inward purchase bill, items, rates, and vendor terms.",
};

export default async function EditPurchaseBillPage() {
  return <NewPurchaseBillPage />;
}
