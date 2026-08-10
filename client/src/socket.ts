import {io, Socket} from "socket.io-client"

let playerId = localStorage.getItem("player_id");
if(!playerId) {
    playerId = "usr_" + Math.random().toString(36).substring(2, 11);
    localStorage.setItem("player_id", playerId);
}

export let socket: Socket;
const currentHost = window.location.hostname;

export function getLink(nickname: string, group: string) {
    return `http://${currentHost}:3000?nickname=${nickname}&group=${group}`;
}

export function connectSocket(nickname: string, group: string){
    localStorage.setItem("player_nickname", nickname);
    socket = io(`http://${currentHost}:3000`, {
        reconnection: true,
        reconnectionAttempts: 5, // helps with kick also so it doesn't spam reconnects
        reconnectionDelay: 1000, // makes it not auto insta reconnect after kick, also less bs when disconnect
        auth: {
            playerId: playerId,
            nickname: nickname,
            group: group || nickname
        }
    });
}