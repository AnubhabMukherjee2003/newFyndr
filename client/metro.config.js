const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
// The separate USB test build has its own application ID, session, and local API.
const config = process.env.MATCH_USB_TEST === '1' ? {
  resolver: {resolveRequest(context, name, platform) {
    return context.resolveRequest(context, name === './mobileConfig' ? './mobileConfig.usb' : name, platform);
  }},
} : {};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
