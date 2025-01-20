import RoundByeRepository from "../repositories/roundByeRepository";
import CsvParser from "../csvParser";
import {logger} from "../app";
import {RoundByeImport, StoredRoundBye} from "../states.ts";

class RoundByeImportService {

    async importByes(csvPath: string, rounds: Map<number, string>, entrantPlayers: Map<string, string>): Promise<Set<StoredRoundBye>> {
        const records: RoundByeImport[] = await new CsvParser().load(csvPath);
        const roundByes: Set<StoredRoundBye> = new Set();
        for (const record of records) {
            const round_id: string = rounds.get(+record.round);
            const entrant_player_id: string = entrantPlayers.get(record.player);
            const response: StoredRoundBye = await RoundByeRepository.create(round_id, entrant_player_id);
            if (!!response) {
                roundByes.add(response);
                logger.info(`Bye added with UUID ${response.id}`);
            }
        }

        return roundByes;
    }
}

export default RoundByeImportService;