import React, { useEffect, useState } from 'react'
import {connectSocket, socket} from "./socket"
import './App.css'
import {type GameState, SOCKET_EVENTS} from "../../shared/types"

function App() {
    const [nickname, setNickname] = useState<string>("");
    const [hasJoined, setHasJoined] = useState<boolean>(false);
    const [group, setGroup] = useState<string>("");
    //const [points, setPoints] = useState<number>(100);

    const [gameState, setGameState] = useState<GameState>({
        buzzedPlayer: null,
        hostPlayerId: null,
        players: []
    });

    const localPlayerId = localStorage.getItem("player_id");
    const isHost = localPlayerId !== null && localPlayerId === gameState.hostPlayerId;
    const currentBuzzedPlayer = gameState.buzzedPlayer;
    const isLocked = currentBuzzedPlayer !== null;
    const buzzedPlayerObj = gameState.players.find(p => p.id === currentBuzzedPlayer);
    const buzzedName = buzzedPlayerObj?.nickname ?? "Someone";
    //const buzzedGroup = buzzedPlayerObj?.group ?? "No Group";

    useEffect(()=>{
        const savedName = localStorage.getItem("player_nickname") || "";
        const savedGroup = localStorage.getItem("player_group") || "";

        if(savedName){
            setNickname(savedName);
            setGroup(savedGroup);
            connectSocket(savedName, savedGroup || savedName)
            setHasJoined(true);
        }
    }, []);

    useEffect(()=>{
        if (!hasJoined || !socket) return;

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
          const cleanName = nickname.trim();
          const cleanGroup = group.trim() || cleanName;
          localStorage.setItem("player_nickname", cleanName);
          localStorage.setItem("player_group", cleanGroup);
          connectSocket(cleanName, cleanGroup);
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
                      <label htmlFor="group">
                          Team (Optional):
                      </label>
                      <input
                          id="group"
                          type="text"
                          value={group}
                          onChange={(e) => setGroup(e.target.value)}
                          placeholder="Leave blank for solo"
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
            <h1>Buzzer App {isHost && "(Host)"}</h1>
              <div className = "status">
                  {isLocked ? (
                      <h2>
                          {currentBuzzedPlayer === localPlayerId ? "You buzzed!" : `${buzzedName} buzzed!` }
                      </h2>
                  ):(
                      <h2>Ready</h2>
                  )}
              </div>
              {isHost ? (
                  <div className="host-panel">
                      <h3>Host Console</h3>
                  </div>
              ):(
                  <div className="player-panel">
                      <button
                          type="button"
                          onClick={() => socket?.emit(SOCKET_EVENTS.BUZZ)}
                          disabled={isLocked}
                      >
                          {isLocked ? "Locked" : "Buzz"}
                      </button>
                  </div>
              )}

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
