import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false, // Disable React Strict Mode
  // One permanent download address for the Android app; only the destination changes per release.
  // The newest APK is a GitHub Release asset (never expires, downloads straight away). Until the
  // first GitHub release exists it points at the current EAS build (v1.2, build 46).
  async redirects() {
    const LATEST_APK = process.env.LATEST_APK_URL
      || 'https://expo.dev/artifacts/eas/Q2385iBn-h5Wle32oDRBkC_FrvANXme-O-Rz0lErlFQ.apk';
    return [
      { source: '/apk/latest', destination: LATEST_APK, permanent: false },
      { source: '/download/android', destination: LATEST_APK, permanent: false },
      // old links in older apps and posts (those files were never deployed)
      { source: '/apk/sempaihq-v1.1.apk', destination: LATEST_APK, permanent: false },
    ];
  },
  turbopack: {
    root: __dirname,
    resolveAlias: {
      '@/*': './src/*'
    }
  }
};

export default nextConfig;
