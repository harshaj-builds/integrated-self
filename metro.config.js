// Sentry's Metro config adds debug IDs to bundles so source maps uploaded during EAS builds match.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
