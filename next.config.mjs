import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false, // Disable React Strict Mode
  // One permanent download address for the Android app; only the destination changes per release.
  // The newest APK is the "SempaiHQ.apk" asset of the latest GitHub Release on paulphysio/SempaiHQ-releases,
  // a public repo that holds only APKs (the app's code repo is private). Never expires, downloads straight
  // away. A new version = a new release there; this link follows it.
  async redirects() {
    const LATEST_APK = process.env.LATEST_APK_URL
      || 'https://github.com/paulphysio/SempaiHQ-releases/releases/latest/download/SempaiHQ.apk';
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
