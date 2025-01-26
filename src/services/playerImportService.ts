import CsvLoader from "../csvParser";
import {cleanPsUsername, validateDiscordUsername} from "../helpers";
import {logger} from "../app";
import PlayerRepository from "../repositories/playerRepository";
import {
    EntrantPlayer,
    Player,
    SheetPlayer,
} from "../interfaces/player";
import {Tournament} from "../interfaces/tournament";

class PlayerImportService {

    async importPlayers(csvPath: string): Promise<Set<Player>> {
        const players: Set<Player> = new Set();
        const records: SheetPlayer[] = await new CsvLoader().load(csvPath);

        for (const record of records) {
            const cleanPsUser: string = cleanPsUsername(record.showdown_user).toLowerCase();
            if (!!record.discord_user) validateDiscordUsername(record.discord_user);
            const existingPlayer: Player | null =  await PlayerRepository.findPlayer(cleanPsUser);
            if (!!existingPlayer) {
                players.add(existingPlayer);
                logger.info(`Alias ${cleanPsUser} already exists, skipping`);
                continue;
            }
            const playerResponse: Player = await PlayerRepository.createPlayer({
                ps_user: cleanPsUser,
                discord_user: record.discord_user?.toLowerCase(),
                discord_id: record.discord_id,
            });
            players.add(playerResponse);
            logger.info(`Player added as '${playerResponse.spreadsheetAlias.psAlias}'`);
        }
        return players;
    }

    async importEntrantPlayers(players: Set<Player>, tournament: Tournament): Promise<Set<EntrantPlayer>> {
        const entrantPlayers: Set<EntrantPlayer> = new Set();
        for (const player of players) {
            try {
                const response: EntrantPlayer = await PlayerRepository.createEntrantPlayer(player, tournament);
                entrantPlayers.add(response);
                logger.info(`Entrant '${player.spreadsheetAlias.psAlias}' added with UUID ${response.id}`);
            } catch (error) {
                if (error.status === 409) {
                    const existingEntrantPlayer: EntrantPlayer = await PlayerRepository.getEntrantPlayer(player, tournament);
                    entrantPlayers.add(existingEntrantPlayer);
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