import React from 'react';
import { Text, View } from 'react-native';
import { MISSIONS, activeMissions } from '../engine/meta';
import { useApp } from '../state/AppState';
import { Bar, Card, Icon } from '../ui/kit';
import { Page } from '../ui/Page';
import { NoteArt } from '../ui/Art';
import { C, text } from '../ui/theme';

export default function Missions() {
  const { progress } = useApp();
  const active = activeMissions(progress);
  const done = MISSIONS.filter((m) => (progress.missions[m.id] ?? 0) >= m.target);
  return (
    <Page title="Missions">
      {active.map((m) => {
        const v = progress.missions[m.id] ?? 0;
        return (
          <Card key={m.id} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[text.strong, { flex: 1 }]}>{m.label}</Text><Text style={text.strong}>{m.reward}</Text><NoteArt size={20} />
            </View>
            <Bar value={v} target={m.target} />
            <Text style={[text.body, { fontSize: 14 }]}>Best run: {v.toLocaleString()} of {m.target.toLocaleString()}</Text>
          </Card>
        );
      })}
      {done.length > 0 && (
        <Card style={{ gap: 8 }}>
          <Text style={text.strong}>{done.length} of {MISSIONS.length} complete</Text>
          {done.map((m) => <View key={m.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Icon name="check" size={18} color={C.mint} /><Text style={text.body}>{m.label}</Text></View>)}
        </Card>
      )}
    </Page>
  );
}
