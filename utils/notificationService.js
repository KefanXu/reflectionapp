import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Request notification permissions
 * @returns {Promise<boolean>} - True if permission granted
 */
export const requestNotificationPermissions = async () => {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('Notification permission not granted');
      return false;
    }

    // For Android, set up notification channel
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('journal-reminders', {
        name: 'Journal Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#5B7FE8',
        sound: 'default',
      });
    }

    return true;
  } catch (error) {
    console.error('Error requesting notification permissions:', error);
    return false;
  }
};

/**
 * Schedule journal reminder notifications based on user preferences
 * @param {object} preferences - User preferences object
 * @param {string} preferences.journalFrequency - 'daily', 'twice-daily', 'weekly', 'custom'
 * @param {object} preferences.reminderTime - {hour, minute}
 * @param {object} preferences.customFrequency - {daysOfWeek: [0-6]}
 */
export const scheduleJournalReminders = async (preferences) => {
  try {
    // Cancel all existing notifications first
    await Notifications.cancelAllScheduledNotificationsAsync();

    if (!preferences || !preferences.reminderTime) {
      console.log('No reminder time set, skipping notification scheduling');
      return;
    }

    const { hour, minute } = preferences.reminderTime;
    const { journalFrequency, customFrequency } = preferences;

    console.log('Scheduling journal reminders:', {
      frequency: journalFrequency,
      time: `${hour}:${minute}`,
      customDays: customFrequency?.daysOfWeek,
    });

    // Determine which days to schedule notifications
    let scheduleDays = [];

    switch (journalFrequency) {
      case 'daily':
        scheduleDays = [0, 1, 2, 3, 4, 5, 6]; // All days
        break;

      case 'twice-daily':
        // Schedule for all days, but we'll add two times per day
        scheduleDays = [0, 1, 2, 3, 4, 5, 6];
        break;

      case 'weekly':
        scheduleDays = [0]; // Sunday (can be customized)
        break;

      case 'custom':
        scheduleDays = customFrequency?.daysOfWeek || [];
        break;

      default:
        console.log('No journal frequency set');
        return;
    }

    // Schedule notifications for each day
    for (const dayOfWeek of scheduleDays) {
      const trigger = {
        type: 'calendar',
        hour,
        minute,
        weekday: dayOfWeek + 1, // expo-notifications uses 1-7 (Sunday = 1)
        repeats: true,
        channelId: Platform.OS === 'android' ? 'journal-reminders' : undefined,
      };

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Time to reflect 🌟',
          body: 'Record your mood and thoughts for today',
          sound: 'default',
          data: { type: 'journal-reminder' },
        },
        trigger,
      });

      console.log(`Scheduled notification for day ${dayOfWeek} at ${hour}:${minute}`);
    }

    // If twice-daily, schedule a second notification 12 hours later
    if (journalFrequency === 'twice-daily') {
      const secondHour = (hour + 12) % 24;

      for (const dayOfWeek of scheduleDays) {
        const trigger = {
          type: 'calendar',
          hour: secondHour,
          minute,
          weekday: dayOfWeek + 1,
          repeats: true,
          channelId: Platform.OS === 'android' ? 'journal-reminders' : undefined,
        };

        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Time for your second reflection 🌟',
            body: 'Check in with yourself and record your mood',
            sound: 'default',
            data: { type: 'journal-reminder' },
          },
          trigger,
        });

        console.log(`Scheduled second notification for day ${dayOfWeek} at ${secondHour}:${minute}`);
      }
    }

    // Log all scheduled notifications for debugging
    const allNotifications = await Notifications.getAllScheduledNotificationsAsync();
    console.log(`Total scheduled notifications: ${allNotifications.length}`);
  } catch (error) {
    console.error('Error scheduling notifications:', error);
  }
};

/**
 * Cancel all scheduled notifications
 */
export const cancelAllNotifications = async () => {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    console.log('All notifications cancelled');
  } catch (error) {
    console.error('Error cancelling notifications:', error);
  }
};

/**
 * Get all scheduled notifications (for debugging)
 */
export const getScheduledNotifications = async () => {
  try {
    const notifications = await Notifications.getAllScheduledNotificationsAsync();
    console.log('Scheduled notifications:', JSON.stringify(notifications, null, 2));
    return notifications;
  } catch (error) {
    console.error('Error getting scheduled notifications:', error);
    return [];
  }
};

/**
 * Handle notification responses (when user taps on a notification)
 */
export const addNotificationResponseListener = (callback) => {
  return Notifications.addNotificationResponseReceivedListener(callback);
};

/**
 * Handle foreground notifications (when notification is received while app is open)
 */
export const addNotificationReceivedListener = (callback) => {
  return Notifications.addNotificationReceivedListener(callback);
};
