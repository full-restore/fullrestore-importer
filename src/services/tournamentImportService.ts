import CsvLoader from "../csvParser";
import {logger} from "../app";
import FormatRepository from "../repositories/formatRepository";
import PlayerRepository from "../repositories/playerRepository";
import TournamentRepository from "../repositories/tournamentRepository";
import {SheetTournament, Tournament, TournamentDto} from "../interfaces/tournament";
import {Player} from "../interfaces/player";
import {makeEmptyFieldsNull} from "../helpers";

class TournamentImportService {

    async importTournament(csvPath: string): Promise<Tournament> {
        const tournamentData: SheetTournament[] = await new CsvLoader().load(csvPath);
        if (tournamentData.length > 1) {
            logger.error(`No uploading more than 1 tournament at a time. It's rude.`);
            throw new Error("UploadingMoreThanOneTournamentAtATimeError");
        }
        const tournament: TournamentDto = tournamentData[0];
        if (!!tournament.individual_winner) {
            const winner: Player = await PlayerRepository.findPlayer(tournament.individual_winner);
            tournament.individual_winner = winner.id;
        } else {
            logger.warn(`WARNING: tournament winner not matched to a player ID`);
        }
        logger.info("Processing format...");
        await FormatRepository.create(tournament.format);
        makeEmptyFieldsNull(tournament);
        return await TournamentRepository.create({
            ...tournament
        });
    }
}

export default TournamentImportService;