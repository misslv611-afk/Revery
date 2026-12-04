import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GameWorld } from '../components/world/GameWorld';
import { GameHUD } from '../components/hud/GameHUD';
import { MobilityMap } from '../components/map/MobilityMap';
import { useAuth } from '../contexts/AuthContext';
import { useAvatarStore } from '../features/avatar/avatarStore';
import { useMobilityController } from '../hooks/useMobilityController';
import '../App.css';

export function WorldPage() {
  useMobilityController();
  const { activeUserId } = useAuth();
  const loadAvatar = useAvatarStore((state) => state.loadForUser);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setEntered(true), 550);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (activeUserId) loadAvatar(activeUserId);
  }, [activeUserId, loadAvatar]);

  return (
    <main className="game-shell">
      <GameWorld />

      <div className="world-vignette" aria-hidden="true" />

      <GameHUD />
      <MobilityMap />
      <div className="world-attribution">Map data © OpenStreetMap contributors · Foreground GPS only</div>

      <AnimatePresence>
        {!entered && (
          <motion.div
            className="world-intro"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55 }}
          >
            <motion.div
              className="intro-mark"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <span className="brand-glyph">R</span>
              <div>
                <strong>REVERY</strong>
                <small>AWAKENING THE WILD</small>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
