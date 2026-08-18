import OrdersPage from "@/app/orders/page";
export default async function CustomerOrdersPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) { return <OrdersPage searchParams={searchParams} />; }
