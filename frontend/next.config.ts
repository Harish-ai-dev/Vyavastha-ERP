import { withReticle } from '@reticlehq/next';
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["bcryptjs"],
  compress: true,
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  experimental: {
    // Eliminates "node process exited before we could connect to it" in Turbopack / PostCSS on Windows / Node 24
    turbopackPluginRuntimeStrategy: "workerThreads" as any,
  },
  async rewrites() {
    const backendUrl = process.env.BACKEND_URL || 'http://127.0.0.1:20203';
    return [
      { source: '/assets/:path*', destination: `${backendUrl}/assets/:path*` },
      { source: '/uploads/:path*', destination: `${backendUrl}/uploads/:path*` },
      { source: '/api/uploads/:path*', destination: `${backendUrl}/uploads/:path*` },
      { source: '/api/v1/:path*', destination: `${backendUrl}/api/v1/:path*` },
      { source: '/api/v2/accounting/ledgers', destination: `${backendUrl}/api/v1/finance/ledger` },
      { source: '/api/finance/:path*', destination: `${backendUrl}/api/v1/finance/:path*` },
      { source: '/api/leads', destination: `${backendUrl}/api/v1/crm/leads` },
      { source: '/api/leads/:path*', destination: `${backendUrl}/api/v1/crm/leads/:path*` },
      { source: '/api/opportunities', destination: `${backendUrl}/api/v1/crm/opportunities` },
      { source: '/api/opportunities/:path*', destination: `${backendUrl}/api/v1/crm/opportunities/:path*` },
      { source: '/api/warehouses', destination: `${backendUrl}/api/v1/inventory/warehouses` },
      { source: '/api/stock_entries', destination: `${backendUrl}/api/v1/inventory/stock-entries` },
      { source: '/api/assets', destination: `${backendUrl}/api/v1/assets` },
      { source: '/api/assets/:path*', destination: `${backendUrl}/api/v1/assets/:path*` },
      { source: '/api/rma', destination: `${backendUrl}/api/v1/rma` },
      { source: '/api/rma/:path*', destination: `${backendUrl}/api/v1/rma/:path*` },
      { source: '/api/attendance/:path*', destination: `${backendUrl}/api/v1/attendance/:path*` },
      { source: '/api/salary_slips', destination: `${backendUrl}/api/v1/hr/salary-slips` },
      { source: '/api/salary_slips/:path*', destination: `${backendUrl}/api/v1/hr/salary-slips/:path*` },
      { source: '/api/projects', destination: `${backendUrl}/api/v1/projects` },
      { source: '/api/projects/:path*', destination: `${backendUrl}/api/v1/projects/:path*` },
      { source: '/api/purchase-invoices', destination: `${backendUrl}/api/v1/purchases` },
      { source: '/api/purchase-invoices/:path*', destination: `${backendUrl}/api/v1/purchases/:path*` },
      { source: '/api/customers', destination: `${backendUrl}/api/v1/parties?party_type=CUSTOMER` },
      { source: '/api/customers/:path*', destination: `${backendUrl}/api/v1/parties/:path*` },
      { source: '/api/clients/:path*', destination: `${backendUrl}/api/v1/parties/:path*` },
      { source: '/api/products/:path*', destination: `${backendUrl}/api/v1/inventory/:path*` },
      { source: '/api/quotes/:path*', destination: `${backendUrl}/api/v1/quotations/:path*` },
      { source: '/api/quotations/:path*', destination: `${backendUrl}/api/v1/quotations/:path*` },
      { source: '/api/invoices', destination: `${backendUrl}/api/v1/sales/invoices` },
      { source: '/api/invoices/:path*', destination: `${backendUrl}/api/v1/sales/invoices/:path*` },
      { source: '/api/employees/:path*', destination: `${backendUrl}/api/v1/employees/:path*` },
      { source: '/api/users/:path*', destination: `${backendUrl}/api/users/:path*` },
      { source: '/api/settings/:path*', destination: `${backendUrl}/api/v1/settings/:path*` },
      { source: '/api/dashboard/:path*', destination: `${backendUrl}/api/v1/dashboard/:path*` },
      { source: '/api/analytics/:path*', destination: `${backendUrl}/api/v1/analytics/:path*` },
      { source: '/api/backups/:path*', destination: `${backendUrl}/api/v1/backups/:path*` },
    ];
  },
  allowedDevOrigins: ["vyavastha.space", "*.vyavastha.space", "192.168.1.40", "localhost"],
};

export default withReticle(nextConfig);
