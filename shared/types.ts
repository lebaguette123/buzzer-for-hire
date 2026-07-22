export const SOCKET_EVENTS ={
    BUZZ: "buzz",
    RESET: "reset",
    UPDATE_STATE: "update_state",
    SCORE_ADJUST: "score_adjust",
    END_GAME: "end_game",
    LEAVE_GAME: "leave_game",
    KICK_PLAYER: "kick_player",
} as const;

export interface Player{
    id: string;
    nickname: string;
    score: number;
    group: string;
}
export interface GameState {
    buzzedPlayer: string | null;
    hostPlayerId: string | null;
    players: Player[];
    groupPoints: { [groupName: string]: number };
}