// Firebase's google-services.json (Android push, FCM V1) comes from the EAS file variable GOOGLE_SERVICES_JSON,
// so its API key stays out of this public repo. Locally, set it to a path to the file.
module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}) },
});
