import React, { useEffect, useState } from 'react'
import {connectSocket, socket} from "./socket"
import './App.css'
import {type GameState, SOCKET_EVENTS} from "../../shared/types"

function App() {
    const savedName = localStorage.getItem("player_nickname") || "";
    const [nickname, setNickname] = useState<string>("");
    const [hasJoined, setHasJoined] = useState<boolean>(false);

    const [gameState, setGameState] = useState<GameState>({
        buzzedPlayer: null,
        players: []
    });
    const currentBuzzedPlayer = gameState.buzzedPlayer;
    const isLocked = currentBuzzedPlayer !== null;
    const buzzedPlayerObj = gameState.players.find(p => p.id === currentBuzzedPlayer);
    const buzzedName = buzzedPlayerObj ? buzzedPlayerObj.nickname : "Someone";

    useEffect(()=>{
        if (!hasJoined || !socket) return;
        if (savedName && !socket){
            connectSocket(savedName);
        }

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
      }, [hasJoined]);

      const handleJoinGame = (e: React.SyntheticEvent)=> {
          e.preventDefault();
          if(!nickname.trim()) return;
          connectSocket(nickname.trim());
          setHasJoined(true);
      }

      if (!hasJoined){
          return (
              <div className = "Login">
                  <h1>Join Game</h1>
                  <form onSubmit={handleJoinGame}>
                      <label htmlFor="nickname">Enter Your Nickname:</label>
                      <input
                          id="nickname"
                          type="text"
                          value={nickname}
                          onChange={(e) => setNickname(e.target.value)}
                          maxLength={100}
                          required
                      />
                      <button type="submit">
                          Join
                      </button>
                  </form>
              </div>
          );
      }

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
            type="button" onClick={() => socket?.emit(SOCKET_EVENTS.BUZZ)} disabled={isLocked}>
                {isLocked ? "Locked" : "Buzz"}
            </button>
              <button type="button" onClick={() => socket.emit(SOCKET_EVENTS.RESET)}>
                  Reset Buzzer
              </button>
              <div className = "playerList">
                  <h3>Connected Players ({gameState.players.length})</h3>
                  <ul>
                      {gameState.players.map(player => (
                          <li key={player.id}>
                              {player.nickname} {player.id === localStorage.getItem("player_id") ? "(You)" : ""}
                          </li>
                      ))}
                  </ul>
              </div>
          </div>
      );
}

export default App
