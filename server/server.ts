import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io"
import {type Player, type GameState, SOCKET_EVENTS} from "../shared/types.js";

const app = express();
const server = createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const activePlayers: Record<string, Player & { currentSocketId: string; }> = {};
let buzzedPlayerId: string | null = null;
let hostPlayerId: string | null = null;

function broadcastGameState(){
    const state: GameState ={
        buzzedPlayer: buzzedPlayerId,
        hostPlayerId: hostPlayerId,
        players: Object.values(activePlayers).map(p => ({
            id: p.id,
            nickname: p.nickname,
            score: p.score,
            group: p.group,
        }))
    }
    io.emit(SOCKET_EVENTS.UPDATE_STATE, state);
}
io.on("connection", (socket) => {
    const playerId = socket.handshake.auth.playerId;
    const nickname = socket.handshake.auth.nickname || `Player_${socket.id.substring(0,4)}`;
    const group = socket.handshake.auth.group || nickname;

    if (!playerId || !nickname) {
        console.log(`Rejected connection: Missing playerId from socket ${socket.id} to new socket: ${socket.id}`);
        socket.disconnect()
        return;
    }
    if(activePlayers[playerId]){
        activePlayers[playerId].currentSocketId = socket.id;
        console.log(`[Reconnected] ${nickname} resumed their session.`)
    }
    else{
        activePlayers[playerId] ={
            id:playerId,
            nickname: nickname,
            currentSocketId:socket.id,
            score:0,
            group:group
        };
    }

    if(!hostPlayerId || !activePlayers[hostPlayerId]){
        hostPlayerId = playerId;
        console.log(`Host designated. Player: ${nickname} (${playerId})`);
    }

    broadcastGameState();

    socket.on("disconnect", () => {
        console.log(`Socket disconnected: ${socket.id}`);
        if (activePlayers[playerId]) {
            if (socket.id === activePlayers[playerId].currentSocketId) {
                delete activePlayers[playerId];

                if (hostPlayerId === playerId) {
                    hostPlayerId = null;
                    console.log("Host has left the game.");
                }
                if (buzzedPlayerId === playerId) {
                    buzzedPlayerId = null;
                }

                broadcastGameState();
            }
        }
    });

    socket.on(SOCKET_EVENTS.BUZZ, ()=>{
        if(playerId === hostPlayerId) return;
        if (!buzzedPlayerId) {
            buzzedPlayerId = playerId;
            console.log(`Buzzer pressed by: ${activePlayers[playerId]?.nickname}`);
            broadcastGameState();
        }
    });
    socket.on(SOCKET_EVENTS.RESET, ()=>{
        if(playerId !== hostPlayerId){
            console.warn(`Unauthorized reset by ${nickname}`)
            return;
        }
        buzzedPlayerId = null;
        console.log("Buzzer reset");
        broadcastGameState();
    });
    socket.on(SOCKET_EVENTS.SCORE_ADJUST, (data: { targetName: string; points: number }) => {
        if (playerId !== hostPlayerId) return;
        Object.values(activePlayers).forEach(p => {
            if(p.group === data.targetName){
                p.score += data.points
            }
        });

        if (buzzedPlayerId && activePlayers[buzzedPlayerId]){
            if(activePlayers[buzzedPlayerId]?.group === data.targetName){
                buzzedPlayerId = null;
            }
        }
        broadcastGameState();
    });

    socket.on(SOCKET_EVENTS.END_GAME, (data: { clearGroups: boolean }) => {
        if (playerId !== hostPlayerId) return;

        buzzedPlayerId = null;

        Object.values(activePlayers).forEach(p => {
            p.score = 0;
            if (data?.clearGroups) {
                p.group = "";
            }
        });

        broadcastGameState();
    });

});

const PORT = 3000;
server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server started on port ${PORT}. Players connect using local IP`);
});




