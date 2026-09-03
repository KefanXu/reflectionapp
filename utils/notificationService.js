import * as Notifications from 'expo-notifications';
import { Platform, Alert, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const JOURNAL_REMINDER_CHANNEL_ID = 'journal-reminders';
const JOURNAL_REMINDER_CHANNEL_NAME = 'Journal Reminders';
const EXACT_ALARM_PROMPT_KEY = '@exact_alarm_prompt_last_shown';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let hasPromptedExactAlarmThisSession = false;

const getTriggerChannelConfig = () => (
  Platform.OS === 'android'
    ? { channelId: JOURNAL_REMINDER_CHANNEL_ID }
    : {}
);

const getAndroidContentExtras = () => (
  Platform.OS === 'android'
    ? { priority: Notifications.AndroidNotificationPriority.HIGH }
    : {}
);

const ensureAndroidNotificationChannel = async () => {
  if (Platform.OS !== 'android') {
    return;
  }

  await Notifications.setNotificationChannelAsync(JOURNAL_REMINDER_CHANNEL_ID, {
    name: JOURNAL_REMINDER_CHANNEL_NAME,
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#5B7FE8',
    sound: 'default',
    enableVibrate: true,
    enableLights: true,
  });
};

/**
 * On Android 12+, SCHEDULE_EXACT_ALARM may be denied by default (especially
 * Android 14+). Without it, AlarmManager falls back to inexact scheduling
 * and notifications can be delayed by minutes or hours. This helper checks
 * the runtime permission and shows a one-time-per-session prompt directing
 * the user to Settings so they can grant it.
 */
const promptForExactAlarmsIfNeeded = async () => {
  if (Platform.OS !== 'android' || hasPromptedExactAlarmThisSession) {
    return;
  }

  try {
    const permissions = await Notifications.getPermissionsAsync();
    const canScheduleExact = permissions?.android?.canScheduleExactNotifications;

    if (canScheduleExact !== false) {
      console.log('[Notifications] Exact alarm permission is granted');
      return;
    }

    console.log('[Notifications] Exact alarm permission NOT granted — notifications may be delayed');

    const lastPrompt = await AsyncStorage.getItem(EXACT_ALARM_PROMPT_KEY);
    if (lastPrompt) {
      const daysSince = (Date.now() - Number(lastPrompt)) / (1000 * 60 * 60 * 24);
      if (daysSince < 7) {
        console.log('[Notifications] Suppressing exact-alarm prompt (last shown', daysSince.toFixed(1), 'days ago)');
        return;
      }
    }

    hasPromptedExactAlarmThisSession = true;
    await AsyncStorage.setItem(EXACT_ALARM_PROMPT_KEY, String(Date.now()));

    Alert.alert(
      'Enable Exact Reminders',
      'To receive journal reminders on time, please enable "Alarms & reminders" for this app in your device settings.\n\nWithout this, reminders may be delayed.',
      [
        { text: 'Later', style: 'cancel' },
        {
          text: 'Open Settings',
          onPress: async () => {
            try {
              await Linking.sendIntent('android.settings.REQUEST_SCHEDULE_EXACT_ALARM');
            } catch {
              Linking.openSettings();
            }
          },
        },
      ],
    );
  } catch (error) {
    console.error('[Notifications] Error checking exact alarm permission:', error);
  }
};

const normalizeReminderTime = (reminderTime) => {
  const hour = Number(reminderTime?.hour);
  const minute = Number(reminderTime?.minute);

  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    return null;
  }

  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    return null;
  }

  return { hour, minute };
};

const buildDailyTrigger = (hour, minute) => ({
  type: Notifications.SchedulableTriggerInputTypes.DAILY,
  hour,
  minute,
  ...getTriggerChannelConfig(),
});

const buildWeeklyTrigger = (weekday, hour, minute) => ({
  type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
  weekday,
  hour,
  minute,
  ...getTriggerChannelConfig(),
});

const buildDateTrigger = (date) => ({
  type: Notifications.SchedulableTriggerInputTypes.DATE,
  date,
  ...getTriggerChannelConfig(),
});

/**
 * Request notification permissions
 * @returns {Promise<boolean>} - True if permission granted
 */
export const requestNotificationPermissions = async () => {
  try {
    await ensureAndroidNotificationChannel();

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

    // On Android 12+, exact alarm permission may be denied by default.
    // Prompt the user to enable it so notifications fire on time.
    await promptForExactAlarmsIfNeeded();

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
    await ensureAndroidNotificationChannel();

    // Cancel only journal reminder notifications (not reflection day reminders)
    const allNotifications = await Notifications.getAllScheduledNotificationsAsync();
    const journalReminderNotifications = allNotifications.filter(
      notification => notification.content?.data?.type === 'journal-reminder'
    );

    for (const notification of journalReminderNotifications) {
      await Notifications.cancelScheduledNotificationAsync(notification.identifier);
    }

    console.log(`[Notifications] Cancelled ${journalReminderNotifications.length} existing journal reminder notifications`);

    if (!preferences || !preferences.reminderTime) {
      console.log('No reminder time set, skipping notification scheduling');
      return;
    }

    const normalizedReminderTime = normalizeReminderTime(preferences.reminderTime);
    if (!normalizedReminderTime) {
      console.log('Invalid reminder time, skipping notification scheduling');
      return;
    }

    const { hour, minute } = normalizedReminderTime;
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
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Time to journal 🌟',
            body: 'Record your mood and thoughts for today',
            sound: 'default',
            ...getAndroidContentExtras(),
            data: { type: 'journal-reminder' },
          },
          trigger: buildDailyTrigger(hour, minute),
        });
        console.log(`Scheduled daily notification at ${hour}:${minute}`);
        break;

      case 'twice-daily':
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Time to journal 🌟',
            body: 'Record your mood and thoughts for today',
            sound: 'default',
            ...getAndroidContentExtras(),
            data: { type: 'journal-reminder' },
          },
          trigger: buildDailyTrigger(hour, minute),
        });
        console.log(`Scheduled first daily notification at ${hour}:${minute}`);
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

    for (const dayOfWeek of scheduleDays) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Time to journal 🌟',
          body: 'Record your mood and thoughts for today',
          sound: 'default',
          ...getAndroidContentExtras(),
          data: { type: 'journal-reminder' },
        },
        trigger: buildWeeklyTrigger(dayOfWeek + 1, hour, minute), // Sunday = 1
      });

      console.log(`Scheduled weekly notification for day ${dayOfWeek} at ${hour}:${minute}`);
    }

    // If twice-daily, schedule a second daily notification 12 hours later.
    if (journalFrequency === 'twice-daily') {
      const secondHour = (hour + 12) % 24;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Time for your second journal entry 🌟',
          body: 'Check in with yourself and record your mood',
          sound: 'default',
          ...getAndroidContentExtras(),
          data: { type: 'journal-reminder' },
        },
        trigger: buildDailyTrigger(secondHour, minute),
      });

      console.log(`Scheduled second daily notification at ${secondHour}:${minute}`);
    }

    // Log all scheduled notifications for debugging
    const updatedNotifications = await Notifications.getAllScheduledNotificationsAsync();
    console.log(`Total scheduled notifications: ${updatedNotifications.length}`);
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
 * Clean up duplicate or buggy notifications (call this once on app startup)
 * Only cleans up if there are too many notifications or delivered ones
 * Does NOT cancel properly scheduled future notifications
 */
export const cleanupNotifications = async () => {
  try {
    // Dismiss any delivered reflection day notifications from notification center
    // These are the ones that already fired and are causing the problem
    const deliveredNotifications = await Notifications.getPresentedNotificationsAsync();
    console.log(`[Cleanup] Found ${deliveredNotifications.length} delivered notifications in notification center`);

    const deliveredReflectionNotifs = deliveredNotifications.filter(
      notif => notif.request?.content?.data?.type === 'reflection-day-reminder'
    );

    if (deliveredReflectionNotifs.length > 0) {
      console.log(`[Cleanup] Dismissing ${deliveredReflectionNotifs.length} delivered reflection day notifications`);
      await Promise.all(
        deliveredReflectionNotifs.map(notif =>
          Notifications.dismissNotificationAsync(notif.request.identifier)
        )
      );
      console.log('[Cleanup] Dismissed all delivered reflection day notifications');
    }

    // Check scheduled notifications - only clean up if there are MORE than 4
    const allNotifications = await Notifications.getAllScheduledNotificationsAsync();
    console.log(`[Cleanup] Found ${allNotifications.length} total scheduled notifications`);

    const reflectionDayNotifications = allNotifications.filter(
      notification => notification.content?.data?.type === 'reflection-day-reminder'
    );

    console.log(`[Cleanup] Found ${reflectionDayNotifications.length} reflection day notifications`);

    // Only cancel if there are MORE than 4 (indicating duplicates)
    if (reflectionDayNotifications.length > 4) {
      console.log('[Cleanup] Too many reflection day notifications - cancelling all to reschedule');

      await Promise.all(
        reflectionDayNotifications.map(notification =>
          Notifications.cancelScheduledNotificationAsync(notification.identifier)
        )
      );

      console.log('[Cleanup] Cancelled excess notifications');

      // Clear the scheduling metadata so they can be rescheduled
      await AsyncStorage.removeItem(LAST_SCHEDULED_KEY);
      await AsyncStorage.removeItem(LAST_REMINDER_TIME_KEY);
      console.log('[Cleanup] Cleared scheduling metadata to allow rescheduling');
    } else if (reflectionDayNotifications.length > 0) {
      console.log('[Cleanup] Reflection day notification count looks normal (0-4), leaving them scheduled');
    }
  } catch (error) {
    console.error('[Cleanup] Error during notification cleanup:', error);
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
 * Debug helper - logs all scheduled AND delivered notifications with details
 */
export const debugScheduledNotifications = async () => {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const delivered = await Notifications.getPresentedNotificationsAsync();

  console.log('=== ALL SCHEDULED NOTIFICATIONS ===');
  console.log('Total scheduled:', scheduled.length);
  console.log('Total delivered (in notification center):', delivered.length);

  if (scheduled.length > 0) {
    console.log('\n--- SCHEDULED ---');
    scheduled.forEach((notif, index) => {
      const triggerDate = notif.trigger?.date ? new Date(notif.trigger.date) : null;
      console.log(`\n[${index + 1}] ${notif.content?.title}`);
      console.log('  ID:', notif.identifier);
      console.log('  Type:', notif.content?.data?.type);
      console.log('  Trigger:', triggerDate ? triggerDate.toISOString() : 'N/A');
      console.log('  Is Future:', triggerDate ? (triggerDate > new Date()) : 'N/A');
    });
  }

  if (delivered.length > 0) {
    console.log('\n--- DELIVERED (IN NOTIFICATION CENTER) ---');
    delivered.forEach((notif, index) => {
      console.log(`\n[${index + 1}] ${notif.request?.content?.title}`);
      console.log('  ID:', notif.request?.identifier);
      console.log('  Type:', notif.request?.content?.data?.type);
      console.log('  Date:', notif.date);
    });
  }

  return { scheduled, delivered };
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

/**
 * Schedule reflection day reminders based on user's first journal entry
 * Reflection days occur every 7 days starting on the 7th day (6 days after the first journal entry)
 * Only schedules the next 4 reflection days (1 month ahead) to avoid notification spam
 * @param {array} allJournalRecords - All journal records to determine first entry date
 * @param {object} reminderTime - {hour, minute} for when to send the notification
 */
let isSchedulingReflectionDays = false;
const LAST_SCHEDULED_KEY = '@reflection_notifications_last_scheduled';
const LAST_REMINDER_TIME_KEY = '@reflection_notifications_reminder_time';

export const scheduleReflectionDayReminders = async (allJournalRecords, reminderTime) => {
  // Prevent multiple simultaneous calls
  if (isSchedulingReflectionDays) {
    console.log('[Notifications] Already scheduling reflection days, skipping duplicate call');
    return;
  }

  isSchedulingReflectionDays = true;

  try {
    await ensureAndroidNotificationChannel();

    // First, dismiss any already-delivered reflection day notifications from notification center
    const deliveredNotifications = await Notifications.getPresentedNotificationsAsync();
    const deliveredReflectionNotifs = deliveredNotifications.filter(
      notif => notif.request?.content?.data?.type === 'reflection-day-reminder'
    );

    if (deliveredReflectionNotifs.length > 0) {
      console.log(`[Notifications] Dismissing ${deliveredReflectionNotifs.length} delivered reflection day notifications from notification center`);
      await Promise.all(
        deliveredReflectionNotifs.map(notif =>
          Notifications.dismissNotificationAsync(notif.request.identifier)
        )
      );
    }

    // Check when we last scheduled and if reminder time changed
    const lastScheduledStr = await AsyncStorage.getItem(LAST_SCHEDULED_KEY);
    const lastReminderTimeStr = await AsyncStorage.getItem(LAST_REMINDER_TIME_KEY);

    if (!reminderTime || reminderTime.hour === undefined || reminderTime.minute === undefined) {
      console.log('[Notifications] No reminder time set, cannot schedule reflection day reminders');
      return;
    }

    const normalizedReminderTime = normalizeReminderTime(reminderTime);
    if (!normalizedReminderTime) {
      console.log('[Notifications] Invalid reminder time, cannot schedule reflection day reminders');
      return;
    }

    const currentReminderTimeStr = `${normalizedReminderTime.hour}:${normalizedReminderTime.minute}`;

    const now = new Date();
    const lastScheduled = lastScheduledStr ? new Date(lastScheduledStr) : null;
    const daysSinceLastScheduled = lastScheduled ? (now - lastScheduled) / (1000 * 60 * 60 * 24) : 999;

    console.log(`[Notifications] Last scheduled: ${lastScheduled ? lastScheduled.toISOString() : 'never'}`);
    console.log(`[Notifications] Days since last scheduled: ${daysSinceLastScheduled.toFixed(1)}`);
    console.log(`[Notifications] Last reminder time: ${lastReminderTimeStr || 'never'}`);
    console.log(`[Notifications] Current reminder time: ${currentReminderTimeStr}`);

    const allNotifications = await Notifications.getAllScheduledNotificationsAsync();
    const reflectionDayNotifications = allNotifications.filter(
      notification => notification.content?.data?.type === 'reflection-day-reminder'
    );
    const nowTime = now.getTime();
    const pendingReflectionDayNotifications = reflectionDayNotifications.filter(notification => {
      const triggerDate = notification.trigger?.date ? new Date(notification.trigger.date) : null;
      return !triggerDate || triggerDate.getTime() > nowTime;
    });

    // Only reschedule if:
    // 1. Never scheduled before, OR
    // 2. Reminder time changed, OR
    // 3. It's been more than 7 days (to refresh the rolling 4-week window)
    // 4. Android no longer has pending reflection reminders despite saved metadata
    const reminderTimeChanged = lastReminderTimeStr !== currentReminderTimeStr;
    const needsRefresh = daysSinceLastScheduled > 7;
    const hasPendingReflectionNotifications = pendingReflectionDayNotifications.length > 0;

    if (!reminderTimeChanged && !needsRefresh && lastScheduled && hasPendingReflectionNotifications) {
      console.log('[Notifications] Reflection day notifications already scheduled recently, skipping');
      return;
    }

    if (reminderTimeChanged) {
      console.log('[Notifications] Reminder time changed - rescheduling');
    } else if (needsRefresh) {
      console.log('[Notifications] Been more than 7 days - refreshing notifications');
    } else if (lastScheduled && !hasPendingReflectionNotifications) {
      console.log('[Notifications] Saved schedule metadata found but no pending reflection reminders - rescheduling');
    } else {
      console.log('[Notifications] First time scheduling');
    }

    // Cancel all existing reflection day notifications before rescheduling
    console.log(`[Notifications] Found ${reflectionDayNotifications.length} existing reflection day notifications`);

    if (reflectionDayNotifications.length > 0) {
      await Promise.all(
        reflectionDayNotifications.map(notification =>
          Notifications.cancelScheduledNotificationAsync(notification.identifier)
        )
      );
      console.log(`[Notifications] Cancelled ${reflectionDayNotifications.length} existing reflection day notifications`);
    }

    if (!allJournalRecords || allJournalRecords.length === 0) {
      console.log('[Notifications] No journal records found, cannot schedule reflection day reminders');
      return;
    }

    // Find the first journal entry
    const sortedJournals = [...allJournalRecords].sort((a, b) => {
      const dateA = new Date(a.journalDate);
      const dateB = new Date(b.journalDate);
      return dateA - dateB;
    });

    const firstJournalDateString = sortedJournals[0].journalDate;
    const firstJournalDate = new Date(firstJournalDateString);

    if (isNaN(firstJournalDate.getTime())) {
      console.error('[Notifications] Invalid first journal date:', firstJournalDateString);
      return;
    }

    console.log('[Notifications] First journal entry date:', firstJournalDate.toISOString());

    // Calculate the first reflection day (on the 7th day, which is 6 days after first journal entry)
    const firstReflectionDate = new Date(firstJournalDate);
    firstReflectionDate.setDate(firstReflectionDate.getDate() + 6);
    firstReflectionDate.setHours(0, 0, 0, 0);

    // Get current time with a proper buffer - never schedule for today
    // Use a fresh "now" to account for async operations above
    const currentTime = new Date();
    const minimumScheduleDate = new Date(currentTime);
    // Add 1 day buffer to ensure we never schedule something for today that might fire immediately
    minimumScheduleDate.setDate(minimumScheduleDate.getDate() + 1);
    minimumScheduleDate.setHours(0, 0, 0, 0);

    console.log('[Notifications] Current time:', currentTime.toISOString());
    console.log('[Notifications] Minimum schedule date (tomorrow at midnight):', minimumScheduleDate.toISOString());

    let scheduledCount = 0;
    const maxNotifications = 4; // Only schedule next 4 reflection days (1 month ahead)
    const scheduledDates = [];

    // Find the next reflection days to schedule
    for (let i = 0; i < 52 && scheduledCount < maxNotifications; i++) {
      // Calculate reflection date properly by adding days to the first reflection date
      const reflectionDate = new Date(firstReflectionDate.getTime());
      reflectionDate.setDate(reflectionDate.getDate() + (i * 7));
      reflectionDate.setHours(normalizedReminderTime.hour, normalizedReminderTime.minute, 0, 0);

      const daysDiff = (reflectionDate - currentTime) / (1000 * 60 * 60 * 24);

      // Only schedule if it's at least tomorrow (never schedule for today or past)
      if (reflectionDate.getTime() >= minimumScheduleDate.getTime()) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Reflection Day! 🌟',
            body: 'Today is your reflection day. Take time to review your progress.',
            sound: 'default',
            ...getAndroidContentExtras(),
            data: {
              type: 'reflection-day-reminder',
              reflectionDate: reflectionDate.toISOString(),
            },
          },
          trigger: buildDateTrigger(reflectionDate),
        });

        console.log(`[Notifications] ✓ Scheduled #${scheduledCount + 1} for ${reflectionDate.toLocaleDateString()} at ${reflectionDate.toLocaleTimeString()} (${daysDiff.toFixed(1)} days from now)`);
        scheduledDates.push(reflectionDate.toISOString());
        scheduledCount++;
      } else {
        console.log(`[Notifications] ✗ Skipped ${reflectionDate.toLocaleDateString()} - too close to now (${daysDiff.toFixed(1)} days)`);
      }
    }

    console.log(`[Notifications] Successfully scheduled ${scheduledCount} reflection day reminders:`, scheduledDates);

    if (scheduledCount === 0) {
      await AsyncStorage.removeItem(LAST_SCHEDULED_KEY);
      await AsyncStorage.removeItem(LAST_REMINDER_TIME_KEY);
      console.log('[Notifications] No future reflection day reminders were scheduled; cleared scheduling metadata');
      return;
    }

    // Save the scheduling timestamp and reminder time
    await AsyncStorage.setItem(LAST_SCHEDULED_KEY, new Date().toISOString());
    await AsyncStorage.setItem(
      LAST_REMINDER_TIME_KEY,
      `${normalizedReminderTime.hour}:${normalizedReminderTime.minute}`
    );
    console.log('[Notifications] Saved scheduling metadata to prevent duplicate scheduling');
  } catch (error) {
    console.error('[Notifications] Error scheduling reflection day reminders:', error);
  } finally {
    isSchedulingReflectionDays = false;
  }
};
