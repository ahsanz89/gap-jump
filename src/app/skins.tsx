import React from 'react';
import { Text, View } from 'react-native';
import { SKINS, chooseSkin } from '../engine/meta';
import { useApp } from '../state/AppState';
import { Button, Card } from '../ui/kit';
import { CoinCount, Page } from '../ui/Page';
import { Pip } from '../ui/Pip';
import { C, text } from '../ui/theme';

export default function Skins() {
  const { progress, setProgress, play } = useApp();
  return (
    <Page title="Skins" right={<CoinCount value={progress.coins} />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {SKINS.map((skin, i) => {
          const owned = progress.unlocked.includes(i);
          const wearing = progress.skin === i;
          const short = skin.cost - progress.coins;
          return (
            <Card key={skin.name} style={{ flexGrow: 1, flexBasis: '44%', padding: 14, gap: 10, borderWidth: 4, borderColor: wearing ? C.gold : C.paper }}>
              <View style={{ alignItems: 'center' }}><Pip size={68} skin={i} /></View>
              <Text style={[text.strong, { textAlign: 'center' }]}>{skin.name}</Text>
              <Button kind={!owned && short <= 0 ? 'primary' : 'soft'} disabled={wearing || (!owned && short > 0)}
                label={wearing ? 'Wearing' : owned ? 'Wear' : `${skin.cost}`} detail={wearing || owned ? undefined : short > 0 ? `Need ${short} more` : 'Buy'}
                onPress={() => { const p = chooseSkin(progress, i); if (p) { setProgress(p); if (!owned) play('best'); } }} />
            </Card>
          );
        })}
      </View>
    </Page>
  );
}
