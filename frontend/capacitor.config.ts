import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'vyavastha.app',
  appName: 'vyavastha-app',
  webDir: 'out',
  server: {
    url: 'https://vyavastha.space',
    cleartext: true
  }
};

export default config;
