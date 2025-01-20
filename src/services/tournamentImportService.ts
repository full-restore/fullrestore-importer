import CsvLoader from "../csvParser";
import { logger } from "../app";
import { makeEmptyFieldsNull } from "../helpers";
import FormatRepository from "../repositories/formatRepository";
import PlayerRepository from "../repositories/playerRepository";
import TournamentRepository from "../repositories/tournamentRepository";
import {StoredTournament, TournamentDto} from "../states";

class TournamentImportService {

    async importTournament(csvPath: string): Promise<StoredTournament> {
        const tournamentData: TournamentDto[] = await new CsvLoader().load(csvPath);
        if (tournamentData.length > 1) {
            logger.error(`No uploading more than 1 tournament at a time. It's rude.`);
            throw new Error("UploadingMoreThanOneTournamentAtATimeError");
        }
        const tournament: TournamentDto = tournamentData[0];
        makeEmptyFieldsNull(tournament);
        const player_id = await PlayerRepository.getAlias(tournament.individual_winner);
        tournament.individual_winner = player_id;
        if (!tournament.individual_winner) {
            logger.warn(`WARNING: winner not matched to a player ID`);
        }
        logger.info("Processing format...");
        await FormatRepository.create(tournament.format);
        return await TournamentRepository.create({
            ...tournament
        });
    }
}

export default TournamentImportService;