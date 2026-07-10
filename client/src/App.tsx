import React, { useEffect, useState } from 'react'
import {connectSocket, socket} from "./socket"
import './App.css'
import {type GameState, SOCKET_EVENTS} from "../../shared/types"

function App() {
    const [nickname, setNickname] = useState(() => localStorage.getItem('player_nickname') || "");
    const [hasJoined, setHasJoined] = useState(() => !!localStorage.getItem('player_nickname'));
    const [group, setGroup] = useState(() => localStorage.getItem('player_group') || "");
    const [selectedGroup, setSelectedGroup] = useState<string>("");
    const [clearGroups, setClearGroups] = useState(false);

    const [gameState, setGameState] = useState<GameState>({
        buzzedPlayer: null,
        hostPlayerId: null,
        players: []
    });
    const handleLeaveGame = () => {
        if (socket) {
            socket.emit(SOCKET_EVENTS.LEAVE_GAME);
        }
        localStorage.removeItem('player_nickname');
        localStorage.removeItem('player_group');

        setNickname("");
        setGroup("");
        setHasJoined(false);
    };

    const localPlayerId = localStorage.getItem("player_id");
    const isHost = localPlayerId !== null && localPlayerId === gameState.hostPlayerId;
    const currentBuzzedPlayer = gameState.buzzedPlayer;
    const isLocked = currentBuzzedPlayer !== null;
    const buzzedPlayerObj = gameState.players.find(p => p.id === currentBuzzedPlayer);
    const buzzedName = buzzedPlayerObj?.nickname ?? "Someone";
    const uniqueGroups = Array.from(new Set(gameState.players.map(p => p.group)));

    useEffect(()=>{
        if(nickname){
            connectSocket(nickname, group || nickname);
        }
        //eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(()=>{
        if (hasJoined && !socket){
            connectSocket(nickname, group);
        }
        if (!hasJoined || !socket) return;

        const onConnect = ()=> console.log("Connected:", socket.id);
        const onDisconnect = () => console.log("Disconnected");
        const onUpdateState = (newState: GameState) =>{
            setGameState(newState);
            if (newState.buzzedPlayer !== null){
                const buzzedPlayerObj = newState.players.find(p => p.id === newState.buzzedPlayer);
                if(buzzedPlayerObj){
                    setSelectedGroup(buzzedPlayerObj.group)
                }
            }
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
      }, [hasJoined, nickname, group]);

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
                      <button
                          type="button"
                          onClick={() => socket?.emit(SOCKET_EVENTS.RESET)}
                      >
                          Reset
                      </button>
                      <button
                          type="button"
                          onClick={() => socket?.emit(SOCKET_EVENTS.END_GAME, { clearGroups })}
                      >
                          End Game
                      </button>
                      <input
                          type="checkbox"
                          checked={clearGroups}
                          onChange={(e) => setClearGroups(e.target.checked)}
                      />
                      <button
                          type="button"
                          onClick={handleLeaveGame}
                      >
                          Leave Game
                      </button>
                      <div className="teams-container">
                          {uniqueGroups.map((groupName) => {
                              const groupMembers = gameState.players.filter(p => p.group === groupName);
                              const isSelected = groupName === selectedGroup;

                              return(
                                  <div
                                      key={groupName}
                                      className={`group-card ${isSelected ? "selected-team" : ""}`}
                                  >
                                      <button type="button" onClick={() => setSelectedGroup(groupName)}>
                                          Select {groupName}
                                      </button>

                                      <ul>
                                          {groupMembers.map(player => (
                                              <li key={player.id}>
                                                  {player.nickname} ({player.score} pts)
                                              </li>
                                          ))}
                                      </ul>

                                  </div>
                              );
                          })}
                      </div>

                      {/* TODO: Add more score buttons, and each one should have a -itself */}
                      <div className="points-controls">
                          <button
                              type="button"
                              disabled={!selectedGroup}
                              onClick={() => socket?.emit(SOCKET_EVENTS.SCORE_ADJUST, { targetName: selectedGroup, points: 4})}
                          >
                              +4
                          </button>
                      </div>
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
                      <button
                          type="button"
                          onClick={handleLeaveGame}
                      >
                          Leave Game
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
