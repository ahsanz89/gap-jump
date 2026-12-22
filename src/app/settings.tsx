import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import React from 'react';
import { Text } from 'react-native';
import { useApp } from '../state/AppState';
import { Button, Card, Toggle } from '../ui/kit';
import { Page } from '../ui/Page';
import { text } from '../ui/theme';

export default function Settings() {
  const { settings, setSettings } = useApp();
  const router = useRouter();
  const set = (k: keyof typeof settings) => (v: boolean) => setSettings({ ...settings, [k]: v });
  return (
    <Page title="Settings">
      <Card>
        <Toggle label="Sound" detail="Jumps, coins and crashes" value={settings.sound} onChange={set('sound')} />
        <Toggle label="Music" detail="Background tune" value={settings.music} onChange={set('music')} />
        <Toggle label="Vibration" detail="Small buzz on taps and hits" value={settings.haptics} onChange={set('haptics')} />
        <Toggle label="Fewer effects" detail="No screen shake, sparks or drifting hills" value={settings.reduceEffects} onChange={set('reduceEffects')} />
      </Card>
      <Button label="Replay the tutorial" onPress={() => router.push('/tutorial')} />
      <Card><Text style={text.body}>Gap Jump {Constants.expoConfig?.version}. Plays offline. Your scores stay on this device, and nothing is collected.</Text></Card>
    </Page>
  );
}
