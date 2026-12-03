// SDK 58 rejects --localhost together with --offline (which forces LAN).
// Environment-based offline mode keeps networking disabled AND binds loopback.
process.env.EXPO_OFFLINE = '1';
process.argv = [process.execPath, require.resolve('expo/bin/cli'), 'start', '--web', '--localhost', ...process.argv.slice(2)];
require('expo/bin/cli');