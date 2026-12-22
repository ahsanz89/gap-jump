import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { songUnlocked, totalStars } from '../engine/meta';
import { COURSES, SONGS, noteColor } from '../engine/songs';
import { useApp } from '../state/AppState';
import { Stars } from '../ui/Art';
import { Button, Card, Toggle } from '../ui/kit';
import { Page } from '../ui/Page';
import { C, text } from '../ui/theme';

export default function Songs() {
  const router = useRouter();
  const { progress, settings, setSettings } = useApp();
  const stars = totalStars(progress);
  return (
    <Page title="Songs">
      <Card style={{ paddingVertical: 10 }}>
        <Toggle label="Easy mode" detail="Bigger gaps, and a bump never ends the song" value={settings.easy} onChange={(easy) => setSettings({ ...settings, easy })} />
      </Card>
      {SONGS.map((song, i) => {
        const open = songUnlocked(progress, i);
        const best = progress.best[song.id] ?? 0;
        const go = () => { setSettings({ ...settings, song: i }); router.replace('/play'); };
        return (
          <Card key={song.id} style={{ gap: 10, opacity: open ? 1 : 0.86 }}>
            <Pressable disabled={!open} onPress={go} accessible={false} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[text.strong, { fontSize: 18 }]}>{song.name}</Text>
                  <Text style={[text.body, { fontSize: 14, lineHeight: 19 }]}>{song.origin}{best ? `. Best ${best.toLocaleString()}` : ''}</Text>
                </View>
                <Stars earned={progress.stars[song.id] ?? 0} />
              </View>
              <Contour index={i} />
            </Pressable>
            <Button kind={open ? 'primary' : 'soft'} disabled={!open} label={open ? 'Play' : 'Locked'}
              detail={open ? undefined : `${song.stars - stars} more star${song.stars - stars === 1 ? '' : 's'} to unlock`} onPress={go} />
          </Card>
        );
      })}
    </Page>
  );
}

/** The shape of the tune, drawn from the same data that builds the walls. */
function Contour({ index }: { index: number }) {
  const { pitches, heights } = COURSES[index];
  return (
    <View style={{ height: 40, flexDirection: 'row' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {pitches.slice(0, 24).map((p, i) => (
        <View key={i} style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: heights[i] * 29 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: noteColor(p), borderWidth: 1, borderColor: C.line }} />
        </View>
      ))}
    </View>
  );
}
