import React, { useEffect, useState } from 'react'
import {connectSocket, socket} from "./socket"
import './App.css'
import {type GameState, SOCKET_EVENTS} from "../../shared/types"
import {QRCodeSVG} from "qrcode.react";

function App() {
    const [nickname, setNickname] = useState(() => localStorage.getItem('player_nickname') || "");
    const [hasJoined, setHasJoined] = useState(() => !!localStorage.getItem('player_nickname'));
    const [group, setGroup] = useState(() => localStorage.getItem('player_group') || "");
    const [scoreTarget, setScoreTarget] = useState<{ type: 'group' | 'player'; id: string }>({type: 'group', id: ''});
    const [clearGroups, setClearGroups] = useState(false);
    const [kickMessage, setKickMessage] = useState<string | null>(null);
    const [showKickMessage, setShowKickMessage] = useState(false);
    const [showQrCode, setShowQrCode] = useState(false);

    const [gameState, setGameState] = useState<GameState>({
        buzzedPlayer: null,
        hostPlayerId: null,
        players: [],
        groupPoints: {},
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
        if(!kickMessage){
            setShowKickMessage(false);
            return;
        }

        setShowKickMessage(true);
        const hideTimer = window.setTimeout(()=> setShowKickMessage(false), 2500);
        const clearTimer = window.setTimeout(()=> setKickMessage(null), 3000);

        return ()=>{
            clearTimeout(hideTimer);
            clearTimeout(clearTimer);
        };
    }, [kickMessage]);

    useEffect(()=>{
        if (hasJoined && !socket){
            connectSocket(nickname, group);
        }
        if (!hasJoined || !socket) return;

        const onConnect = ()=> console.log("Connected:", socket.id);
        const onDisconnect = () => console.log("Disconnected");
        const onUpdateState = (newState: GameState) => {
            setGameState(newState);
            if (newState.buzzedPlayer !== null) {
                const buzzedPlayerObj = newState.players.find(p => p.id === newState.buzzedPlayer);
                if (buzzedPlayerObj) {
                    setScoreTarget(currentTarget => {
                        if (currentTarget.id) {
                            return currentTarget;
                        }
                        return {
                            type: 'group',
                            id: buzzedPlayerObj.group
                        };
                    });
                }
            }
        };


        const onKicked = () => {
            setKickMessage("You were kicked from the game.");
            localStorage.removeItem('player_nickname');
            localStorage.removeItem('player_group');
            setNickname("");
            setGroup("");
            setHasJoined(false);
        };

        socket.on("connect", onConnect)
        socket.on("disconnect", onDisconnect)
        socket.on(SOCKET_EVENTS.UPDATE_STATE, onUpdateState);
        socket.on("kicked", onKicked);

        if (socket.connected) onConnect();

        return ()=>{
          socket.off("connect", onConnect);
          socket.off("disconnect", onDisconnect);
          socket.off(SOCKET_EVENTS.UPDATE_STATE, onUpdateState);
          socket.off("kicked", onKicked);

        };
      }, [hasJoined, nickname, group]);

      const handleJoinGame = (e: React.SyntheticEvent)=> {
          e.preventDefault();
          if(!nickname.trim()) return;
          const cleanName = nickname.trim();
          const cleanGroup = group.trim() || cleanName;
          setKickMessage(null);
          localStorage.setItem("player_nickname", cleanName);
          localStorage.setItem("player_group", cleanGroup);
          connectSocket(cleanName, cleanGroup);
          setHasJoined(true);
      }

      const handleKickPlayer = (playerId: string) => {
          if(socket) {
              socket.emit(SOCKET_EVENTS.KICK_PLAYER, playerId);
          }
      }

      if (!hasJoined){
          return (
              <div className="login">
                  <h1 className="form-heading">Login</h1>
                  {kickMessage && (
                      <div className={`kick-message ${showKickMessage ? "visible" : "hidden"}`}>{kickMessage}</div>
                  )}
                  <form className="login-form" onSubmit={handleJoinGame}>
                      <div className="form-group">
                          <label htmlFor="nickname">
                              Enter Your Nickname
                          </label>
                          <input
                              id="nickname"
                              type="text"
                              value={nickname}
                              onChange={(e) => setNickname(e.target.value)}
                              maxLength={100}
                              required
                          />
                      </div>
                      <div className="form-group">
                          <label htmlFor="group">
                              Team (Optional)
                          </label>
                          <input
                              id="group"
                              type="text"
                              value={group}
                              onChange={(e) => setGroup(e.target.value)}
                              placeholder="Leave blank for solo"
                          />
                      </div>
                      <button type="submit">
                          Join Game
                      </button>
                  </form>
              </div>
          );
      }

      return (
          <div className="app">
              <div className="game-header">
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
              </div>
              {isHost ? (
                  <div className="host-panel">
                      <button type="button" className="share-btn" onClick={()=>setShowQrCode(!showQrCode)}>
                          Share
                      </button>
                      {showQrCode && (
                          <div className="qrcode-backdrop" onClick={() => setShowQrCode(false)}>
                              <div className="qrcode" onClick={(e) => e.stopPropagation()}>
                                  <QRCodeSVG
                                      value={`${window.location.origin}`}
                                      size={256}
                                      level="L"
                                      bgColor="#ffffff"
                                      fgColor="#000000"
                                      marginSize={4}
                                  />
                                  <p>Scan to join</p>
                                  <p>Or go to {window.location.origin}</p>
                              </div>
                          </div>
                      )}
                      <div className="host-operations">
                          <h3>Host Console</h3>
                          <div className="host-controls">
                              <div className="host-buttons">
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
                                  <label className="host-checkbox">
                                      <input
                                          type="checkbox"
                                          checked={clearGroups}
                                          onChange={(e) => setClearGroups(e.target.checked)}

                                      /> Reset Groups
                                  </label>
                                  <button
                                      type="button"
                                      onClick={handleLeaveGame}
                                  >
                                      Leave Game
                                  </button>
                              </div>
                              <div className="points-controls">
                                  <button
                                      className="points-add"
                                      type="button"
                                      disabled={!scoreTarget.id}
                                      onClick={() => socket?.emit(SOCKET_EVENTS.SCORE_ADJUST, { targetType: scoreTarget.type, targetId: scoreTarget.id, points: 4 })}
                                  >
                                      +4
                                  </button>
                                  <button
                                      className="points-add"
                                      type="button"
                                      disabled={!scoreTarget.id}
                                      onClick={()=> socket?.emit(SOCKET_EVENTS.SCORE_ADJUST, { targetType: scoreTarget.type, targetId: scoreTarget.id, points: 10 })}
                                  >
                                      +10
                                  </button>
                                  <button
                                      className="points-remove"
                                      type="button"
                                      disabled={!scoreTarget.id}
                                      onClick={()=>socket?.emit(SOCKET_EVENTS.SCORE_ADJUST, { targetType: scoreTarget.type, targetId: scoreTarget.id, points: -4 })}
                                  >
                                      -4
                                  </button>
                                  <button
                                      className="points-remove"
                                      type="button"
                                      disabled={!scoreTarget.id}
                                      onClick={()=>socket?.emit(SOCKET_EVENTS.SCORE_ADJUST, { targetType: scoreTarget.type, targetId: scoreTarget.id, points: -10 })}
                                  >
                                      -10
                                  </button>
                              </div>
                          </div>
                      </div>
                      <div className="teams-container">
                          <table className="host-table">
                              <thead>
                              <tr>
                                  <th>Action</th>
                                  <th>Team / Individual</th>
                                  <th>Status</th>
                                  <th>Roster</th>
                              </tr>
                              </thead>
                              <tbody>
                              {uniqueGroups.map((groupName) => {
                                  const groupMembers = gameState.players.filter(p => p.group === groupName);
                                  const individualSum = groupMembers.reduce((sum, p) => sum + p.score, 0);
                                  const collectiveTeamPoints = (gameState.groupPoints && gameState.groupPoints[groupName]) || 0;
                                  const totalTeamScore = collectiveTeamPoints + individualSum;
                                  const hasActiveBuzzer = groupMembers.some(p => p.id === gameState.buzzedPlayer);
                                  const isGroupSelected = scoreTarget.type === 'group' && scoreTarget.id === groupName;

                                  return (
                                      <tr key={groupName} className={`${isGroupSelected ? "selected-row" : ""} ${hasActiveBuzzer ? "buzzed-row" : ""}`}>
                                          <td>
                                              <button
                                                  type="button"
                                                  className={`select-btn ${isGroupSelected ? "selected-team" : ""}`}
                                                  onClick={() => setScoreTarget({ type: 'group', id: groupName })}
                                              >
                                                  {isGroupSelected ? "Selected Team" : "Select Team"}
                                              </button>
                                          </td>
                                          <td>
                                              <strong>{groupName}</strong> ({totalTeamScore} pts total | {collectiveTeamPoints} team-only pts)
                                          </td>
                                          <td>
                                              {hasActiveBuzzer ? <span className="buzz-badge">BUZZED!</span> : <span className="idle-badge">-</span>}
                                          </td>
                                          <td>
                                              <div className="player-buttons">
                                                  {groupMembers.map(player => {
                                                      const isPlayerSelected = scoreTarget.type === 'player' && scoreTarget.id === player.id;
                                                      return (
                                                          <button
                                                              key={player.id}
                                                              type="button"
                                                              className={`individual-select-btn ${isPlayerSelected ? "active-player-target" : ""}`}
                                                              onClick={() => setScoreTarget({ type: 'player', id: player.id })}
                                                          >
                                                              {player.nickname} ({player.score} pts)
                                                          </button>
                                                      );
                                                  })}
                                              </div>
                                          </td>
                                      </tr>
                                  );
                              })}
                              </tbody>
                          </table>
                      </div>
                  </div>
              ):(
                  <div className="player-panel">
                      <div className="buzz-btn-container">
                          <button
                              type="button"
                              className={`buzz-btn ${isLocked ? "btn-disabled" : "btn-active"}`}
                              onClick={() => socket?.emit(SOCKET_EVENTS.BUZZ)}
                              disabled={isLocked}
                          >
                              {isLocked ? "Locked" : "Buzz"}
                          </button>
                      </div>
                      <div className="other-player-btns">
                          <button
                              className="sigma-buttons"
                              type="button"
                              onClick={()=>setHasJoined(false)}
                          >
                          Change Team / Name
                      </button>
                      <button
                          className="sigma-buttons"
                          type="button"
                          onClick={handleLeaveGame}
                      >
                          Leave Game
                      </button>
                      </div>
                  </div>
              )}

              <div className = "player-list">
                  <h3>Connected Players ({gameState.players.length})</h3>
                  <ul>
                      {gameState.players.map(player => (
                        <li key={player.id} className="player-list-entry">
                            <span className="player-list-name">
                                {player.nickname} [{player.group}] ({player.score} pts) {player.id === localStorage.getItem("player_id") ? " (You)" : ""}
                            </span>
                            {isHost && player.id !== gameState.hostPlayerId && ( // kick button only visible to host
                                <button
                                    className="kick-buttons"
                                    type="button"
                                    onClick={() => handleKickPlayer(player.id)}
                                >
                                    Kick
                                </button>
                            )}
                        </li>
                      ))}
                  </ul>
              </div>
          </div>
      );
}

export default App

