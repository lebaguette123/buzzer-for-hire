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

    if (!playerId) {
        console.log(`Rejected connection: Missing playerId from socket ${socket.id} to new socket: ${socket.id}`);
        socket.disconnect()
        return;
    }
    if(!hostPlayerId){
        hostPlayerId = playerId;
        console.log(`Host designated. Player: ${nickname} (${playerId})`);
    }
    if (activePlayers[playerId]){
        console.log(`Player reconnected! Re-mapping ${activePlayers[playerId].nickname}`);
        activePlayers[playerId].currentSocketId = socket.id;
    } else{
        console.log(`New player joined: ${nickname} (${playerId})`);
        activePlayers[playerId] ={
            id: playerId,
            nickname: nickname,
            score: 0,
            group: group,
            currentSocketId: socket.id,
        };
    }

    broadcastGameState();

    socket.on("disconnect", () =>{
        console.log(`Socket disconnected: ${socket.id}`);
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

});

const PORT = 3000;
server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server started on port ${PORT}. Players connect using local IP`);
});




