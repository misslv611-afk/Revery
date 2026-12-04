import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { GameWorld } from '../components/world/GameWorld';
import { GameHUD } from '../components/hud/GameHUD';
import { ViewPanel } from '../components/hud/ViewPanel';
import { MobilityMap } from '../components/map/MobilityMap';
import { useMobilityController } from '../hooks/useMobilityController';
import { useGameStore } from '../store/gameStore';
import '../App.css';

export function WorldPage() {
  useMobilityController();
  const navigate = useNavigate();

  const activeView = useGameStore((state) => state.activeView);
  const closeView = useGameStore((state) => state.closeView);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setEntered(true), 550);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <main className="game-shell">
      <GameWorld />

      <div className="world-vignette" aria-hidden="true" />

      <GameHUD />
      <MobilityMap />

      <button
        type="button"
        className="world-back-button"
        onClick={() => navigate('/')}
      >
        ← Back to Dashboard
      </button>

      <AnimatePresence>
        {activeView && activeView !== 'explore' && (
          <motion.section
            className="view-panel"
            initial={{ opacity: 0, y: 28, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.99 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <button
              type="button"
              className="icon-button panel-close"
              onClick={closeView}
              aria-label="Close panel"
            >
              <X size={18} />
            </button>

            <ViewPanel view={activeView} />
          </motion.section>
        )}
      </AnimatePresence>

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
