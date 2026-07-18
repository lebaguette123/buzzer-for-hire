import {io, Socket} from "socket.io-client"

let playerId = localStorage.getItem("player_id");
if(!playerId) {
    playerId = "usr_" + Math.random().toString(36).substring(2, 11);
    localStorage.setItem("player_id", playerId);
}

export let socket: Socket;
const currentHost = window.location.hostname;

export function getLink() {
    const nickname = localStorage.getItem("player_nickname");
    const group = localStorage.getItem("player_group") || nickname;
    return `http://${currentHost}:3000?nickname=${nickname}&group=${group}`;
}

export function connectSocket(nickname: string, group: string){
    localStorage.setItem("player_nickname", nickname);
    socket = io(`http://${currentHost}:3000`, {
        auth: {
            playerId: playerId,
            nickname: nickname,
            group: group || nickname
        }
    });
}