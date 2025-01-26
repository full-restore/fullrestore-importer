import RoundRepository from "../repositories/roundRepository";
import CsvParser from "../csvParser";
import {Round, Tournament} from "../interfaces/tournament";

class RoundImportService {

    readonly fillerTimestamp: string = "1970-01-01T00:00:00.000Z";

    async importRounds(csvPath: string, tournament: Tournament, name?: string, deadline?: string): Promise<Set<Round>> {
        const rounds: Set<Round> = new Set();
        const totalRounds: number = (await new CsvParser().load(csvPath))[0].rounds;
        let roundNumber: number = 1;
        while (roundNumber <= totalRounds) {
            const roundResponse: Round = await RoundRepository.create(tournament, roundNumber, name, deadline);
            rounds.add(roundResponse);
            roundNumber++;
        }
        return rounds;
    }
}

export default RoundImportService;
