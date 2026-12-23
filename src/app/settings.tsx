import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import React from 'react';
import { Text } from 'react-native';
import { openPrivacyPolicy } from '../privacy';
import { useApp } from '../state/AppState';
import { Button, Card, Toggle } from '../ui/kit';
import { Page } from '../ui/Page';
import { text } from '../ui/theme';

export default function Settings() {
  const { settings, setSettings } = useApp();
  const router = useRouter();
  const set = (k: 'sound' | 'music' | 'haptics' | 'reduceEffects' | 'easy') => (v: boolean) => setSettings({ ...settings, [k]: v });
  return (
    <Page title="Settings">
      <Card>
        <Toggle label="Easy mode" detail="Bigger gaps, and a bump never ends the song" value={settings.easy} onChange={set('easy')} />
        <Toggle label="Sound" detail="Hops, count-ins and bumps" value={settings.sound} onChange={set('sound')} />
        <Toggle label="Music" detail="The songs and the menu tune" value={settings.music} onChange={set('music')} />
        <Toggle label="Vibration" detail="Small buzz on taps and hits" value={settings.haptics} onChange={set('haptics')} />
        <Toggle label="Fewer effects" detail="No screen shake, sparks or drifting hills" value={settings.reduceEffects} onChange={set('reduceEffects')} />
      </Card>
      <Button label="Replay the tutorial" onPress={() => router.push('/tutorial')} />
      <Button label="Privacy policy" onPress={openPrivacyPolicy} />
      <Card><Text style={text.body}>Hopsong {Constants.expoConfig?.version}. Plays offline. No ads, no account, and nothing is sent to us. Every tune is a traditional or classical melody.</Text></Card>
    </Page>
  );
}
