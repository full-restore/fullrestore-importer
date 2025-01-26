import RoundByeRepository from "../repositories/roundByeRepository";
import CsvParser from "../csvParser";
import {logger} from "../app";
import {Round} from "../interfaces/tournament";
import {EntrantPlayer} from "../interfaces/player";
import {RoundBye, SheetBye} from "../interfaces/pairing";

class RoundByeImportService {

    async importByes(csvPath: string, rounds: Set<Round>, entrantPlayers: Set<EntrantPlayer>): Promise<Set<RoundBye>> {
        const records: SheetBye[] = await new CsvParser().load(csvPath);
        const roundByes: Set<RoundBye> = new Set();
        for (const record of records) {
            const round: Round | undefined = Array.from(rounds).find(round => +record.round === round.roundNumber);
            if (!round) {
                const msg: string = `FATAL: invalid value provided for tournament rounds as ${record.round}`;
                logger.error(msg);
                throw new Error(msg);
            }
            const entrantPlayer: EntrantPlayer | undefined = Array.from(entrantPlayers).find(entrant => entrant.player.spreadsheetAlias.psAlias);
            if (!entrantPlayer) {
                const msg = `FATAL: Player '${record.player}' not identifiable`;
                logger.error(msg);
                throw new Error(msg)
            }
            const response: RoundBye | undefined = await RoundByeRepository.create(round, entrantPlayer);
            if (!!response) {
                roundByes.add(response);
                logger.info(`Bye added with UUID ${response.id}`);
            }
        }
        return roundByes;
    }
}

export default RoundByeImportService;