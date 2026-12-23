import { Linking } from 'react-native';

/** The public policy page. Google Play needs it linked from inside the game too. */
export const PRIVACY_URL = 'https://ahsanz89.github.io/games-legal/hopsong.html';

/** Opens the policy in the browser. With no browser on the device, nothing happens. */
export const openPrivacyPolicy = () => { Linking.openURL(PRIVACY_URL).catch(() => undefined); };
