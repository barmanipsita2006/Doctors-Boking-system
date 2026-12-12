import type { NextConfig } from "next";

// React's dev tooling (error-stack reconstruction, react-refresh) needs eval();
// production never uses it, so 'unsafe-eval' is granted only under `next dev`.
const isDev = process.env.NODE_ENV === "development";

const securityHeaders = [
  // Same shape as the previous helmet config (§73), adapted for the Next server.
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "X-Download-Options", value: "noopen" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "X-XSS-Protection", value: "0" },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), geolocation=(self), payment=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "font-src 'self' https: data:",
      "frame-ancestors 'none'",
      "img-src 'self' data: blob:",
      "object-src 'none'",
      // Razorpay checkout is loaded on demand by PayScreen when the razorpay
      // provider is enabled (mock mode never touches these origins). checkout.js
      // injects its modal iframe and phones home for telemetry/key checks.
      `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com${isDev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "connect-src 'self' ws: wss: https://api.razorpay.com https://lumberjack.razorpay.com",
      "frame-src 'self' https://checkout.razorpay.com",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      // API responses get their headers from the route handlers themselves;
      // pages get the full security set.
      { source: "/((?!api/).*)", headers: securityHeaders },
      { source: "/api/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }] },
    ];
  },
};

export default nextConfig;
