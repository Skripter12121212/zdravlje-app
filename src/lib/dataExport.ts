import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';

export interface ExportResult {
  ok: boolean;
  error?: string;
}

/** Dodaje sve datoteke iz direktorija (ako postoji) u ZIP, pod navedenim imenom mape u arhivi. */
async function addDirectoryToZip(zip: JSZip, dir: Directory, zipFolderName: string): Promise<void> {
  if (!dir.exists) return;
  for (const entry of dir.list()) {
    if (entry instanceof File && entry.exists) {
      const base64 = await entry.base64();
      zip.file(`${zipFolderName}/${entry.name}`, base64, { base64: true });
    }
  }
}

/**
 * Pakira cijelu SQLite bazu (svi podaci — profil, obroci, treninzi, planovi, check-inovi...) i sve
 * lokalno pohranjene fotografije (fotografije kategorija + tjedne fotografije napretka tijela) u
 * jedan ZIP i otvara sistemski dijalog za dijeljenje/spremanje. Sve ostaje na uređaju dok korisnik
 * sam ne odluči kamo će ZIP poslati — ovo je jedini način da korisnik ima rezervnu kopiju, jer
 * aplikacija nema cloud sinkronizaciju.
 */
export async function exportAllDataToZip(): Promise<ExportResult> {
  try {
    const available = await Sharing.isAvailableAsync();
    if (!available) {
      return { ok: false, error: 'Dijeljenje datoteka nije dostupno na ovom uređaju.' };
    }

    const zip = new JSZip();

    const dbFile = new File(Paths.document, 'SQLite/zdravlje.db');
    if (dbFile.exists) {
      const dbBase64 = await dbFile.base64();
      zip.file('zdravlje.db', dbBase64, { base64: true });
    }

    await addDirectoryToZip(zip, new Directory(Paths.document, 'category-photos'), 'fotografije-kategorija');
    await addDirectoryToZip(zip, new Directory(Paths.document, 'checkin-photos'), 'fotografije-napretka');

    const zipBase64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });

    const exportDir = new Directory(Paths.cache, 'export');
    if (!exportDir.exists) exportDir.create();

    const timestamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const zipFile = new File(exportDir, `zdravlje-backup-${timestamp}.zip`);
    if (zipFile.exists) zipFile.delete();
    zipFile.create();
    await zipFile.write(zipBase64, { encoding: 'base64' });

    await Sharing.shareAsync(zipFile.uri, {
      mimeType: 'application/zip',
      dialogTitle: 'Izvezi sve podatke',
    });

    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Nepoznata greška pri izvozu.' };
  }
}
