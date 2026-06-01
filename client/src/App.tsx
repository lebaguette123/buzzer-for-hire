import { useEffect, useState } from 'react'
import { socket } from "./socket"
import './App.css'
import { SOCKET_EVENTS, type GameState } from "../../shared/types"

function App() {
    const [gameState, setGameState] = useState<GameState>({
        buzzedPlayer: null,
        players: []
    });
    const currentBuzzedPlayer = gameState.buzzedPlayer;
    const isLocked = currentBuzzedPlayer !== null;
    const buzzedPlayerObj = gameState.players.find(p => p.id === currentBuzzedPlayer);
    const buzzedName = buzzedPlayerObj ? buzzedPlayerObj.nickname : "Someone";

    useEffect(()=>{
        const onConnect = ()=> console.log("Connected:", socket.id);
        const onDisconnect = () => console.log("Disconnected");
        const onUpdateState = (newState: GameState) =>{
            setGameState(newState);
        };


        socket.on("connect", onConnect)
        socket.on("disconnect", onDisconnect)
        socket.on(SOCKET_EVENTS.UPDATE_STATE, onUpdateState);

        if (socket.connected) onConnect();

        return ()=>{
          socket.off("connect", onConnect);
          socket.off("disconnect", onDisconnect);
          socket.off(SOCKET_EVENTS.UPDATE_STATE, onUpdateState);

        };
      }, []);

      return (
          <div className="App">
            <h1>Buzzer App</h1>
              <div className = "status">
                  {currentBuzzedPlayer ? (
                      <h2>
                          {currentBuzzedPlayer === localStorage.getItem("player_id") ? "You buzzed!" : `${buzzedName} buzzed!` }
                      </h2>
                  ):(
                      <h2>Ready</h2>
                  )}
              </div>
            <button
            type="button" onClick={() => socket.emit(SOCKET_EVENTS.BUZZ)} disabled={isLocked}>
                {isLocked ? "Locked" : "Buzz"}
            </button>
              <button type="button" onClick={() => socket.emit(SOCKET_EVENTS.RESET)}>
                  Reset Buzzer
              </button>
          </div>
      );
}

export default App
