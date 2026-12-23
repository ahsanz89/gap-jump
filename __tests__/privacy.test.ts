import { Linking } from 'react-native';
import { openPrivacyPolicy, PRIVACY_URL } from '../src/privacy';

test('the settings link opens this game\'s own policy page', () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  openPrivacyPolicy();
  expect(PRIVACY_URL).toBe('https://ahsanz89.github.io/games-legal/hopsong.html');
  expect(open).toHaveBeenCalledWith(PRIVACY_URL);
});

test('a device without a browser does not crash', async () => {
  jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
  expect(() => openPrivacyPolicy()).not.toThrow();
  await Promise.resolve();
});
