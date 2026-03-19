import * as Notifications from 'expo-notifications';

export const debugScheduledNotifications = async () => {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  console.log('=== ALL SCHEDULED NOTIFICATIONS ===');
  console.log('Total:', all.length);
  
  all.forEach((notif, index) => {
    console.log(`\n[${index + 1}]`, {
      id: notif.identifier,
      title: notif.content?.title,
      type: notif.content?.data?.type,
      trigger: notif.trigger,
      triggerDate: notif.trigger?.date ? new Date(notif.trigger.date).toISOString() : 'N/A',
    });
  });
  
  return all;
};

export const cancelAllReflectionNotifications = async () => {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  const reflectionNotifs = all.filter(n => n.content?.data?.type === 'reflection-day-reminder');
  
  console.log(`Cancelling ${reflectionNotifs.length} reflection day notifications...`);
  
  await Promise.all(
    reflectionNotifs.map(n => Notifications.cancelScheduledNotificationAsync(n.identifier))
  );
  
  console.log('Done!');
};
