const config = {
  appId: 'com.mochimeadows.dawnduet',
  appName: 'Mochi Meadows 2',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#3c2a6b',
  },
  ios: {
    backgroundColor: '#3c2a6b',
    contentInset: 'automatic',
  },
};

export default config;
