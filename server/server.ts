import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io"
import {type Player, type GameState, SOCKET_EVENTS} from "../shared/types.js";

const app = express();
const server = createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const activePlayers: Record<string, Player & { currentSocketId: string; }> = {};
const disconnectTimeouts: Record<string, NodeJS.Timeout> = {};
const kickedPlayerIds = new Set<string>();
const kickedPlayerTimeouts: Record<string, NodeJS.Timeout> = {};
let groupPoints: { [groupName: string]: number } ={};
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
        })),
        groupPoints: groupPoints || {},
    }
    io.emit(SOCKET_EVENTS.UPDATE_STATE, state);
}

function removePlayer(playerIdToRemove: string, reason: "leave" | "kick") {
    const player = activePlayers[playerIdToRemove];
    if (!player) return;

    if (disconnectTimeouts[playerIdToRemove]) {
        clearTimeout(disconnectTimeouts[playerIdToRemove]);
        delete disconnectTimeouts[playerIdToRemove];
    }

    delete activePlayers[playerIdToRemove];

    if (buzzedPlayerId === playerIdToRemove) {
        buzzedPlayerId = null;
    }

    if (reason === "kick") {
        kickedPlayerIds.add(playerIdToRemove);
        if (kickedPlayerTimeouts[playerIdToRemove]) {
            clearTimeout(kickedPlayerTimeouts[playerIdToRemove]);
        }
        kickedPlayerTimeouts[playerIdToRemove] = setTimeout(() => {
            kickedPlayerIds.delete(playerIdToRemove);
            delete kickedPlayerTimeouts[playerIdToRemove];
        }, 15000);
    }

    if (hostPlayerId === playerIdToRemove) {
        const remaining = Object.keys(activePlayers);
        hostPlayerId = remaining[0] ?? null;
    }

    broadcastGameState();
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

    if (kickedPlayerIds.has(playerId)) {
        console.log(`[Rejected] ${nickname} attempted to reconnect after being kicked.`);
        socket.emit("kicked", { reason: "You were kicked from the game." });
        socket.disconnect(true);
        return;
    }

    if (disconnectTimeouts[playerId]){
        clearTimeout(disconnectTimeouts[playerId]);
        delete disconnectTimeouts[playerId];
        console.log(`[Saved] ${nickname} reconnected before timeout.`);
    }
    if(activePlayers[playerId]){
        activePlayers[playerId].currentSocketId = socket.id;
        activePlayers[playerId].nickname = nickname;
        activePlayers[playerId].group = group || nickname;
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
        if (activePlayers[playerId] && socket.id === activePlayers[playerId].currentSocketId) {
            console.log(`Socket dropped: ${socket.id}. Starting 10s grace period for ${nickname}.`);
            disconnectTimeouts[playerId] = setTimeout(() => {
                console.log(`[Timeout] Erasing stale player: ${nickname}`);
                delete activePlayers[playerId];
                delete disconnectTimeouts[playerId];
                if (hostPlayerId === playerId) {
                    const remaining = Object.keys(activePlayers);
                    hostPlayerId = remaining[0] ?? null;
                }
                if (buzzedPlayerId === playerId) buzzedPlayerId = null;

                broadcastGameState();
            }, 10000);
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
    socket.on(SOCKET_EVENTS.SCORE_ADJUST, (data: { targetType: 'group' | 'player'; targetId: string; points: number }) => {
        if (playerId !== hostPlayerId) return;

        if (data.targetType === 'group') {
            const currentPoints = groupPoints[data.targetId] || 0;
            groupPoints[data.targetId] = currentPoints + data.points;
        } else if (data.targetType === 'player') {
            const targetPlayer = activePlayers[data.targetId];
            if (targetPlayer) {
                targetPlayer.score += data.points;
            }
        }
        buzzedPlayerId = null;
        broadcastGameState();
    });

    socket.on(SOCKET_EVENTS.KICK_PLAYER, (targetPlayerId: string) => {
        if (playerId !== hostPlayerId) return;

        const targetPlayer = activePlayers[targetPlayerId];
        if (!targetPlayer || targetPlayer.id === hostPlayerId) return;

        console.log(`[Kick] Host ${nickname} kicked ${targetPlayer.nickname}.`);

        const targetSocket = io.sockets.sockets.get(targetPlayer.currentSocketId);
        if (targetSocket) {
            targetSocket.emit("kicked", { reason: "You were kicked from the game." });
            targetSocket.disconnect(true);
        }

        removePlayer(targetPlayerId, "kick");
    });

    socket.on(SOCKET_EVENTS.LEAVE_GAME, () => {
        console.log(`[Explicit Leave] ${nickname} clicked leave.`);

        removePlayer(playerId, "leave");
        socket.disconnect();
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




