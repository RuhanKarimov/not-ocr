// Derste içi boş sayfa varsa (ne metin ne fotoğraf; ör. fotoğrafı kaydedilemeden oluşmuş) tek dokunuşla temizleme.
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text } from 'react-native';
import { useLibrary } from '../library/LibraryContext';
import { deletePages, emptyPages, type Book } from '../library/model';
import { space, useTheme } from '../theme';
import { confirmAsync } from '../utils/confirm';
import { useToast } from './Toast';
import { Btn, Card, Row, useStyles } from './ui';

export function EmptyPagesNotice({ book }: { book: Book }) {
  const s = useStyles();
  const { c } = useTheme();
  const toast = useToast();
  const { lib, update } = useLibrary();
  const ids = emptyPages(lib, book);
  if (!ids.length) return null;
  return (
    <Card style={{ gap: space.sm, borderColor: c.warning }}>
      <Row wrap={false}>
        <Ionicons name="alert-circle-outline" size={22} color={c.warning} />
        <Text style={[s.label, { flex: 1 }]}>{ids.length} boş sayfa var</Text>
      </Row>
      <Text style={s.caption}>Bu sayfalarda ne metin ne fotoğraf var (fotoğrafları kaydedilememiş). Silebilirsin.</Text>
      <Row>
        <Btn
          small
          variant="danger"
          icon="trash-outline"
          label={`${ids.length} boş sayfayı sil`}
          onPress={async () => {
            if (!(await confirmAsync(`"${book.title}" dersindeki ${ids.length} boş sayfa silinsin mi? Fotoğraflı ve yazılı sayfalara dokunulmaz.`))) return;
            update((l) => deletePages(l, ids));
            toast(`${ids.length} boş sayfa silindi`, 'info');
          }}
        />
      </Row>
    </Card>
  );
}
