const { withAndroidManifest } = require('@expo/config-plugins');

const BLUETOOTH_PERMISSIONS = [
  { name: 'android.permission.BLUETOOTH', maxSdkVersion: '30' },
  { name: 'android.permission.BLUETOOTH_ADMIN', maxSdkVersion: '30' },
  { name: 'android.permission.BLUETOOTH_CONNECT' },
  { name: 'android.permission.BLUETOOTH_SCAN' },
  { name: 'android.permission.ACCESS_FINE_LOCATION' },
];

const withBluetoothClassic = (config) => {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    if (!Array.isArray(manifest['uses-permission'])) {
      manifest['uses-permission'] = [];
    }

    const existing = manifest['uses-permission'];

    BLUETOOTH_PERMISSIONS.forEach((perm) => {
      const alreadyExists = existing.some(
        (entry) => entry?.$?.['android:name'] === perm.name
      );
      if (!alreadyExists) {
        const attrs = { 'android:name': perm.name };
        if (perm.maxSdkVersion) {
          attrs['android:maxSdkVersion'] = perm.maxSdkVersion;
        }
        existing.push({ $: attrs });
      }
    });

    return modConfig;
  });
};

module.exports = withBluetoothClassic;
