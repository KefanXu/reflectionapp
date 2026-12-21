import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  loadPinnedCardsByScope,
  orderPinnedCards,
  savePinnedCardsForScope,
  togglePinnedCardId,
} from '../utils/pinnedCards';

/**
 * Persist and apply pin-to-top ordering for researcher portal cards.
 * @param {string} scope - e.g. 'overview' | 'participant'
 * @param {string[]} defaultOrder - stable default card ids for this screen
 */
export default function usePinnedCards(scope, defaultOrder) {
  const defaults = Array.isArray(defaultOrder) ? defaultOrder : [];
  const [pinnedIds, setPinnedIds] = useState([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const all = await loadPinnedCardsByScope();
      if (cancelled) return;
      const scoped = Array.isArray(all?.[scope]) ? all[scope] : [];
      setPinnedIds(scoped.filter((id) => defaults.includes(id)));
      setIsReady(true);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [scope, defaults]);

  const orderedIds = useMemo(
    () => orderPinnedCards(defaults, pinnedIds),
    [defaults, pinnedIds],
  );

  const isPinned = useCallback(
    (cardId) => pinnedIds.includes(cardId),
    [pinnedIds],
  );

  const togglePin = useCallback(async (cardId) => {
    if (!defaults.includes(cardId)) return;

    setPinnedIds((current) => {
      const next = togglePinnedCardId(current, cardId);
      savePinnedCardsForScope(scope, next);
      return next;
    });
  }, [defaults, scope]);

  return {
    orderedIds,
    pinnedIds,
    isPinned,
    togglePin,
    isReady,
  };
}
