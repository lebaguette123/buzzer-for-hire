import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io"
import { SOCKET_EVENTS, type Player, type GameState } from "../shared/types.js";

const app = express();
const server = createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const activePlayers: Record<string, Player & { currentSocketId: string}> = {};
let buzzedPlayerId: string | null = null;

function broadcastGameState(){
    const state: GameState ={
        buzzedPlayer: buzzedPlayerId,
        players: Object.values(activePlayers).map(p => ({id: p.id, nickname: p.nickname, score: p.score}))
    }
    io.emit(SOCKET_EVENTS.UPDATE_STATE, state);
}
io.on("connection", (socket) => {
    const playerId = socket.handshake.auth.playerId;
    const nickname = socket.handshake.auth.nickname || `Player_${socket.id.substring(0,4)}`;
    if (!playerId) {
        console.log(`Rejected connection: Missing playerId from socket ${socket.id} to new socket: ${socket.id}`);
        socket.disconnect()
        return;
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
            currentSocketId: socket.id,
        };
    }

    broadcastGameState();

    socket.on("disconnect", () =>{
        console.log(`Socket disconnected: ${socket.id}`);
    });

    socket.on(SOCKET_EVENTS.BUZZ, ()=>{
        if (!buzzedPlayerId) {
            buzzedPlayerId = playerId;
            console.log(`Buzzer pressed by: ${activePlayers[playerId?.nickname]}`);
            broadcastGameState();
        }
    });
    socket.on(SOCKET_EVENTS.RESET, ()=>{
        buzzedPlayerId = null;
        console.log("Buzzer reset");
        io.emit(SOCKET_EVENTS.RESET);
    })
});

server.listen(3000, () => {
    console.log(`Server started on port 3000`);
});




