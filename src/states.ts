
export interface PlayerDto {
    ps_user: string;
    discord_user?: string;
    discord_id?: number;
}
export interface StoredPlayer extends PlayerDto {
    id: string;
    PlayerAlias?: StoredPlayerAlias
}
export interface StoredPlayerAlias {
    player_id: string;
    ps_alias: string;
    Player: StoredPlayer
}
export interface TournamentDto {
    name: string;
    season: number;
    format: string;
    current_round: string;
    prize_pool?: string;
    individual_winner?: string;
}
export interface StoredTournament extends TournamentDto {
    id :string;
}
export interface EntrantPlayerDto {
    player_id: string;
    tournament_id: string;
    entrant_team_id?: string;
    active?: boolean;
    wins?: number;
    losses?: number;
    max_round: number;
    seed?: number;
}
export interface StoredEntrantPlayer extends EntrantPlayerDto {
    id: string;
    Player: StoredPlayer;
    Tournament: StoredTournament;
}
export interface RoundDto {
    tournament_id: string;
    round: number;
    name?: string;
    deadline?: string;
}
export interface StoredRound extends RoundDto {
    id: string;
    deadline: string;
}
export interface RoundByeImport {
    player?: string;
    round?: number;
}
export interface RoundByeDto {
    entrant_player_id?: string;
    round_id?: number;
}
export interface StoredRoundBye extends RoundByeDto {
    id: string;
    round_id: number;
    entrant_player_id: string;
    Round: RoundDto;
    EntrantPlayer: {
        id: string;
        Player: StoredPlayer;
    }
}
export interface PairingImport {
    round: number;
    player1: string;
    player2: string;
    winner?: number | string | null;
    replays?: string[];
    [key: `replay${number}`]: string;
}
export interface PairingDto {
    round_id: string;
    entrant1_id: string;
    entrant2_id: string;
    time_scheduled?: string;
    time_completed?: string;
    winner_id?: string;
}
export interface StoredPairing extends PairingDto {
    id: string;
    createdAt: string;
    updatedAt: string;
    Round: {
        id: string;
        round: number;
        name: string;
        Tournament: {
            id: string;
            name: string;
            season: number;
        };
        Entrant1: {
            id: string;
            Player: {
                id: string;
                ps_user: string;
                discord_user: string;
                PlayerAlias: StoredPlayerAlias[];
            };
        };
        Entrant2: {
            id: string;
            Player: {
                id: string;
                ps_user: string;
                discord_user: string;
                PlayerAlias: StoredPlayerAlias[];
            };
        };
        Winner: {
            id: string;
            Player: {
                id: string;
                ps_user: string;
                discord_user: string;
                PlayerAlias: StoredPlayerAlias[];
            };
        };
        Replays: StoredReplay;
    };
}
export interface ReplayDto {
    url: string;
    pairing_id: string;
    match_number: number;
}
export interface StoredReplay extends ReplayDto {}
