// Extends app.json with what depends on the build environment.
//
// Push notifications on Android need Firebase's google-services.json. It is
// not committed: upload it once as an EAS file secret named
// GOOGLE_SERVICES_JSON (see docs/AGENT_APP_PUSH_AND_UPDATES.md), or place it
// next to this file for a local build. Without it the app still builds and
// runs; notices then reach agents only through the in-app inbox.

const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const local = path.join(__dirname, 'google-services.json');
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(local) ? './google-services.json' : undefined);

  return {
    ...config,
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    plugins: [
      ...(config.plugins ?? []),
      ['expo-notifications', { icon: './assets/adaptive-icon-mono.png', color: '#1228BE' }],
    ],
  };
};
