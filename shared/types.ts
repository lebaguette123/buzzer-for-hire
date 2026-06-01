const SOCKET_EVENTS ={
    BUZZ: "buzz",
    RESET: "reset",
    UPDATE_STATE: "update_state"
} as const;

interface Player{
    id: string;
    nickname: string;
    score: number;
}
interface GameState {
    buzzedPlayer: string | null;
    players: Player[];
}

export {SOCKET_EVENTS}
export type {Player, GameState};