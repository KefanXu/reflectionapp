import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'researcher_pinned_cards_v1';

/**
 * Merge default card order with a pinned-id list.
 * Pinned cards stay on top (most recently pinned first); others keep default order.
 */
export const orderPinnedCards = (defaultOrder, pinnedIds = []) => {
  const defaults = Array.isArray(defaultOrder) ? defaultOrder : [];
  const pinned = (Array.isArray(pinnedIds) ? pinnedIds : [])
    .filter((id, index, list) => defaults.includes(id) && list.indexOf(id) === index);
  const unpinned = defaults.filter((id) => !pinned.includes(id));
  return [...pinned, ...unpinned];
};

export const togglePinnedCardId = (pinnedIds = [], cardId) => {
  const list = Array.isArray(pinnedIds) ? [...pinnedIds] : [];
  const index = list.indexOf(cardId);
  if (index >= 0) {
    list.splice(index, 1);
    return list;
  }
  return [cardId, ...list];
};

export const loadPinnedCardsByScope = async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (error) {
    console.error('[pinnedCards] Failed to load:', error);
    return {};
  }
};

export const savePinnedCardsForScope = async (scope, pinnedIds) => {
  try {
    const all = await loadPinnedCardsByScope();
    const next = {
      ...all,
      [scope]: Array.isArray(pinnedIds) ? pinnedIds : [],
    };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch (error) {
    console.error('[pinnedCards] Failed to save:', error);
    return null;
  }
};
