// Publishes an over-the-air update (JavaScript and images only) to the
// terminals on one channel. Native changes (new packages, app.json
// plugins, permissions) still need a new build. The runtime version is the
// app version: an update only reaches builds of that version, so bump
// "version" in app.json with every new build.
//
//   pnpm run update preview "Fix the receipt layout"
//   pnpm run update production "Fix the receipt layout"
//
// The API address is baked in at bundle time, so it is set here: an update
// published without it would leave the app unable to reach SureWina.

const { spawnSync } = require('child_process');

const [channel, ...words] = process.argv.slice(2);
const message = words.join(' ').trim();
if (!['preview', 'production'].includes(channel) || !message) {
  console.error('Usage: pnpm run update <preview|production> "What changed"');
  process.exit(1);
}

const apiUrl = (process.env.EXPO_PUBLIC_API_URL || 'https://api.surewina.com/v1').trim();
if (!apiUrl.startsWith('https://')) {
  console.error(`Refusing to publish: EXPO_PUBLIC_API_URL must be https (got ${apiUrl}).`);
  process.exit(1);
}

console.log(`Publishing to ${channel} with API ${apiUrl}`);
const result = spawnSync(
  'npx',
  ['eas-cli', 'update', '--channel', channel, '--platform', 'android', '--message', JSON.stringify(message)],
  { stdio: 'inherit', shell: true, env: { ...process.env, EXPO_PUBLIC_API_URL: apiUrl } },
);
process.exit(result.status ?? 1);
