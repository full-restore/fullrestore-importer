import CsvLoader from "../csvParser";
import {cleanPsUsername, validateDiscordUsername} from "../helpers";
import {logger} from "../app";
import PlayerRepository from "../repositories/playerRepository";
import {PlayerDto, StoredEntrantPlayer, StoredPlayer, StoredPlayerAlias, StoredTournament} from "../states";

class PlayerImportService {

    async importPlayers(csvPath: string): Promise<Set<StoredPlayer>> {
        const players: Set<StoredPlayer> = new Set();
        const records: PlayerDto[] = await new CsvLoader().load(csvPath);

        for (const record of records) {
            const cleanPsUser: string = cleanPsUsername(record.ps_user).toLowerCase();
            if (!!record.discord_user) validateDiscordUsername(record.discord_user);
            const existingPlayer: StoredPlayerAlias | null =  await PlayerRepository.getAlias(cleanPsUser);
            if (!!existingPlayer) {
                players.add({
                    id: existingPlayer.player_id,
                    ps_user: existingPlayer.Player.ps_user,
                    discord_user: existingPlayer.Player.discord_user,
                    discord_id: existingPlayer.Player.discord_id,
                    PlayerAlias: {
                        player_id: existingPlayer.player_id,
                        ps_alias: existingPlayer.ps_alias
                    }
                });
                logger.info(`Alias ${cleanPsUser} already exists, skipping`);
                continue;
            }
            const playerResponse: StoredPlayer = await PlayerRepository.createPlayer({
                ps_user: cleanPsUser,
                discord_user: record.discord_user.toLowerCase(),
                discord_id: record.discord_id,
            });
            players.add({
                ...playerResponse,
                PlayerAlias: {
                    player_id: playerResponse.PlayerAlias.player_id,
                    ps_alias: cleanPsUser
                }
            },);
            logger.info(`Player added as '${cleanPsUser}'`);
        }
        return players;
    }

    async importEntrantPlayers(players: Set<StoredPlayer>, tournament: StoredTournament): Promise<Set<StoredEntrantPlayer>> {
        const entrantPlayers: Set<StoredEntrantPlayer> = new Set();
        for (const player of players) {
            try {
                const response: StoredEntrantPlayer = await PlayerRepository.createEntrantPlayer(player.id, tournament.id);
                entrantPlayers.add({
                    ...response,
                    Player: player
                });
                logger.info(`Entrant added with UUID ${response.id}`);
            } catch (error) {
                if (error.status === 409) {
                    const existingEntrantPlayer: StoredEntrantPlayer = await PlayerRepository.getEntrantPlayer(player.id, tournament.id);
                    entrantPlayers.add({
                        ...existingEntrantPlayer,
                        Player: player
                    });
                    logger.warn(`WARNING: duplicate entry found with UUID ${existingEntrantPlayer.id}`);
                } else {
                    throw (error);
                }
            }

        }
        return entrantPlayers;
    }
}

export default PlayerImportService;