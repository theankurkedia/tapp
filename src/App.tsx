import React from 'react';
import { DetailsOverlay, Game } from './components';
import { RealtimeContext } from './context';
import { realtime } from './realtime';
import { GameDataType } from './types';

function App() {
  const [gameData, setGameData] = React.useState<GameDataType>({});
  const [loggedIn, setLoggedIn] = React.useState(false);
  const resetGameData = React.useCallback(() => {
    // Leaving frees the name and the slot so both players can rejoin from the login form.
    void realtime.leaveRoom();
    setLoggedIn(false);
    setGameData({});
  }, []);

  return (
    <RealtimeContext.Provider value={realtime}>
      <Game gameData={gameData} resetGameData={resetGameData} />
      <DetailsOverlay
        loggedIn={loggedIn}
        setLoggedIn={setLoggedIn}
        setGameData={setGameData}
        isOverlayVisible={
          !(gameData.room && gameData.users && gameData.users.length > 1)
        }
      />
    </RealtimeContext.Provider>
  );
}

export default App;
