import CsvLoader from "../csvParser";
import RoundRepository from "../repositories/roundRepository";
import CsvParser from "../csvParser";
import {StoredRound} from "../states.ts";

class RoundImportService {

    readonly fillerTimestamp: string = "1970-01-01T00:00:00.000Z";

    async importRounds(csvPath: string, tournament_id: string, deadline?: string): Promise<Set<StoredRound>> {
        const rounds: Set<StoredRound> = new Set();
        const totalRounds: number = (await new CsvParser().load(csvPath))[0].rounds;
        let i: number = 1;
        while (i <= totalRounds) {
            const roundResponse: StoredRound = await RoundRepository.create({
                tournament_id: tournament_id,
                round: i,
                deadline: this.fillerTimestamp
            });
            rounds.add(roundResponse);
            i++;
        }
        return rounds;
    }
}

export default RoundImportService;
