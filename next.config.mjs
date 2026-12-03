/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [{ source: "/sw.js", headers: [
      { key: "Content-Type", value: "application/javascript; charset=utf-8" },
      { key: "Cache-Control", value: "no-store, max-age=0" },
      { key: "Service-Worker-Allowed", value: "/" },
      { key: "X-Content-Type-Options", value: "nosniff" }
    ] }];
  },
  outputFileTracingIncludes: {
    "/api/invoices/\\[id\\]/pdf": [
      "./node_modules/pdfkit/js/standard-fonts/**/*"
    ]
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb"
    }
  }
};

export default nextConfig;
