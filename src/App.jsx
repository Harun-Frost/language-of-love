import React, { useState } from 'react';
import LanguageOfLoveScene from './components/LanguageOfLoveScene.jsx';
import BotanicalStudioScene from './components/BotanicalStudioScene.jsx';

export default function App() {
  const [mode, setMode] = useState('love'); // 'love' | 'bouquet'

  return (
    <main className="app-shell">
      {mode === 'love' ? <LanguageOfLoveScene /> : <BotanicalStudioScene />}

      <div className="mode-switcher" role="tablist" aria-label="Experience mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'love'}
          onClick={() => setMode('love')}
          className={`mode-btn ${mode === 'love' ? 'active' : ''}`}
        >
          Language of Love
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'bouquet'}
          onClick={() => setMode('bouquet')}
          className={`mode-btn ${mode === 'bouquet' ? 'active' : ''}`}
        >
          Botanical Bouquet
        </button>
      </div>
    </main>
  );
}
