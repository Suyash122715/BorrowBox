import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchSaved, saveItem, unsaveItem } from '../api/community.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';
import { parseError } from '../api/client.js';

const WishlistContext = createContext(null);
export const useWishlist = () => useContext(WishlistContext);

// Holds the ids of saved items so every card can show its heart without its own request.
export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const [ids, setIds] = useState(new Set());

  useEffect(() => {
    if (!user) { setIds(new Set()); return; }
    fetchSaved().then((d) => setIds(new Set(d.ids))).catch(() => {});
  }, [user]);

  // Optimistic: flip the heart now, undo if the server refuses.
  const toggle = useCallback(async (itemId) => {
    const wasSaved = ids.has(itemId);
    const flip = (on) => setIds((s) => { const n = new Set(s); if (on) n.add(itemId); else n.delete(itemId); return n; });
    flip(!wasSaved);
    try {
      await (wasSaved ? unsaveItem(itemId) : saveItem(itemId));
      toast.success(wasSaved ? 'Removed from saved items' : 'Saved for later');
    } catch (e) { flip(wasSaved); toast.error(parseError(e).message); }
  }, [ids, toast]);

  return <WishlistContext.Provider value={{ ids, toggle, isSaved: (id) => ids.has(id) }}>{children}</WishlistContext.Provider>;
}
