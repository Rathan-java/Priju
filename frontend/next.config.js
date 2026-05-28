/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // Whitelist OCI Object Storage so <Image> can optimize product photos.
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'objectstorage.*.oraclecloud.com',
      },
    ],
  },
};

module.exports = nextConfig;
