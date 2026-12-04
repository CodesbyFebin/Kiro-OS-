/** Browser runtime integrations may require COOP/COEP; configure only after validating deployment host. */
const nextConfig = { reactStrictMode: true, transpilePackages: ['@kiro-os/shared-contracts'] };
export default nextConfig;
