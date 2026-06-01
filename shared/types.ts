export const SOCKET_EVENTS ={
    BUZZ: "buzz",
    RESET: "reset",
    UPDATE_STATE: "update_state"
} as const;

export interface Player{
    id: string;
    nickname: string;
    score: number;
}
export interface GameState {
    buzzedPlayer: string | null;
    players: Player[];
}