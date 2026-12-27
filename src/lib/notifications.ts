import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

const CHANNEL_ID = 'kreatin';
const REMINDER_END_HOUR = 22;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Postavlja kanal za obavijesti i traži dozvolu ako je još nema. Sigurno pozvati više puta. */
export async function ensureNotificationsReady(): Promise<boolean> {
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Podsjetnik za kreatin',
      importance: AndroidImportance.HIGH,
    });
  } catch {
    // Kanal za obavijesti ponekad ne uspije u Expo Go-u (nepodudaranje verzije klijenta);
    // obavijesti i dalje rade preko zadanog kanala, pa nastavljamo bez prekida.
  }
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/** Zakazuje podsjetnike svaki puni sat od `fromHour` do 22h, samo za preostale (buduće) sate danas. */
export async function scheduleCreatineReminders(fromHour: number): Promise<string[]> {
  const ready = await ensureNotificationsReady();
  if (!ready) return [];

  const now = new Date();
  const ids: string[] = [];
  for (let hour = fromHour; hour <= REMINDER_END_HOUR; hour++) {
    const fireDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, 0, 0, 0);
    if (fireDate.getTime() <= now.getTime()) continue;
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Kreatin 💊',
        body: 'Jesi li danas popio/la kreatin?',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireDate },
    });
    ids.push(id);
  }
  return ids;
}

export async function cancelCreatineReminders(ids: string[]): Promise<void> {
  await Promise.all(
    ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {}))
  );
}
