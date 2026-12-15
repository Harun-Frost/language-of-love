import React, { useState } from 'react';
import LanguageOfLoveScene from './components/LanguageOfLoveScene.jsx';
import BotanicalStudioScene from './components/BotanicalStudioScene.jsx';

const FLOWER_DOTS = [
  {
    id: 'love',
    label: 'Language of Love',
    dotStyle: {
      background: 'radial-gradient(circle at 35% 35%, #ffc4dc, #ec4899)',
      boxShadow: '0 0 10px rgba(236, 72, 153, 0.75)',
    },
  },
  {
    id: 'lily',
    label: 'Lily',
    dotStyle: {
      background: 'radial-gradient(circle at 35% 35%, #fff0f6, #db2777)',
      boxShadow: '0 0 10px rgba(219, 39, 119, 0.75)',
    },
  },
  {
    id: 'rose',
    label: 'Rose',
    dotStyle: {
      background: 'radial-gradient(circle at 35% 35%, #fda4af, #dc2626)',
      boxShadow: '0 0 10px rgba(220, 38, 38, 0.75)',
    },
  },
  {
    id: 'spider-lily',
    label: 'Spider Lily',
    dotStyle: {
      background: 'radial-gradient(circle at 35% 35%, #fde047, #ef4444)',
      boxShadow: '0 0 10px rgba(239, 68, 68, 0.75)',
    },
  },
  {
    id: 'sunflower',
    label: 'Sunflower',
    dotStyle: {
      background: 'radial-gradient(circle at 35% 35%, #fef08a, #eab308)',
      boxShadow: '0 0 10px rgba(234, 179, 8, 0.75)',
    },
  },
  {
    id: 'lavender',
    label: 'Lavender',
    dotStyle: {
      background: 'radial-gradient(circle at 35% 35%, #e9d5ff, #9333ea)',
      boxShadow: '0 0 10px rgba(147, 51, 234, 0.75)',
    },
  },
  {
    id: 'hydrangea',
    label: 'Hydrangea',
    dotStyle: {
      background: 'radial-gradient(circle at 35% 35%, #bae6fd, #3b82f6)',
      boxShadow: '0 0 10px rgba(59, 130, 246, 0.75)',
    },
  },
  {
    id: 'mixed-bouquet',
    label: 'Mixed Bouquet',
    dotStyle: {
      background: 'conic-gradient(#f43f5e, #facc15, #38bdf8, #a855f7, #f43f5e)',
      boxShadow: '0 0 10px rgba(255, 255, 255, 0.45)',
    },
  },
];

export default function App() {
  const [activeItem, setActiveItem] = useState('love');
  const [replayNonce, setReplayNonce] = useState(0);

  const handleSelect = (id) => {
    if (id === 'love' && activeItem === 'love') {
      setReplayNonce((n) => n + 1);
    } else {
      setActiveItem(id);
    }
  };

  return (
    <main className="app-shell">
      {activeItem === 'love' ? (
        <LanguageOfLoveScene replayNonce={replayNonce} />
      ) : (
        <BotanicalStudioScene flowerId={activeItem} />
      )}

      <p className="dedication">Tha gaol agam ort, Ava</p>

      <nav className="dot-nav" aria-label="Flowers">
        {FLOWER_DOTS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-label={item.label}
            aria-pressed={activeItem === item.id}
            onClick={() => handleSelect(item.id)}
            className={`dot-btn ${activeItem === item.id ? 'active' : ''}`}
            style={item.dotStyle}
          />
        ))}
      </nav>
    </main>
  );
}
