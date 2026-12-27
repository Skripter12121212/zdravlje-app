import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '@/components/ui/Card';
import { CardHeader } from '@/components/ui/CardHeader';
import { exportAllDataToZip } from '@/lib/dataExport';
import { colors, fonts } from '@/lib/theme';

export default function BackupScreen() {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    const result = await exportAllDataToZip();
    setExporting(false);
    if (!result.ok) setError(result.error ?? 'Izvoz nije uspio.');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.container}>
        <Card>
          <CardHeader icon="archive-outline" title="Izvezi sve podatke" />
          <Text style={styles.helperText}>
            Svi tvoji podaci (profil, obroci, treninzi, planovi, check-inovi) i sve fotografije
            (fotografije kategorija obroka/vježbi i tjedne fotografije napretka tijela) žive
            isključivo na ovom uređaju — aplikacija nema cloud sinkronizaciju. Ako obrišeš
            aplikaciju, izgubiš uređaj ili se podaci slučajno obrišu, sve je trajno izgubljeno bez
            ove kopije.
          </Text>
          <Text style={styles.helperText}>
            Ovaj gumb pakira sve to u jednu ZIP datoteku i otvara sistemski dijalog za dijeljenje —
            možeš je spremiti u Google Drive, poslati sebi na e-mail, ili je samo spremiti lokalno.
            Fotografije napretka ostaju jednako privatne kao i inače — ZIP ide samo tamo gdje ti
            odlučiš.
          </Text>
          <TouchableOpacity style={styles.exportBtn} onPress={handleExport} disabled={exporting}>
            {exporting ? (
              <ActivityIndicator color={colors.dark} />
            ) : (
              <Text style={styles.exportBtnText}>Izvezi sve podatke (ZIP)</Text>
            )}
          </TouchableOpacity>
          {error && <Text style={styles.errorText}>{error}</Text>}
        </Card>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 20, gap: 28 },
  helperText: { color: colors.textSecondary, fontSize: 12, marginTop: 8, lineHeight: 17 },
  exportBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  exportBtnText: { color: colors.dark, fontFamily: fonts.bold },
  errorText: { color: colors.danger, fontSize: 12, marginTop: 10 },
});
