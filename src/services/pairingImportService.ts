import CsvParser from "../csvParser";
import {cleanPsUsername, makeEmptyFieldsNull} from "../helpers";
import {logger} from "../app";
import PairingRepository from "../repositories/pairingRepository";

console.log('PairingRepository:', PairingRepository);
console.log('createPairing exists:', 'createPairing' in PairingRepository);
console.log('Methods:', Object.getOwnPropertyNames(PairingRepository));

import {PairingDto, PairingImport, StoredPairing, StoredReplay} from "../states.ts";

class PairingImportService {

    readonly fillerTimestamp: string = "1970-01-01T00:00:00.000Z";

    async importPairings(csvPath: string, rounds: Map<number, string>, entrantPlayers: Map<string, string>): Promise<Set<StoredPairing>> {
        const pairings: Set<StoredPairing> = new Set();
        const replaysData: Set<StoredReplay> = new Set();
        const pairingsData: PairingImport[] = await new CsvParser().load(csvPath);

        for (const pairing of pairingsData) {
            let { round, player1, player2, winner } = pairing;
            player1 = cleanPsUsername(player1).toLowerCase();
            player2 = cleanPsUsername(player2).toLowerCase();
            if (typeof winner === "string") winner = cleanPsUsername(winner).toLowerCase();
            makeEmptyFieldsNull(pairing);
            const round_id: string = rounds.get(+round);
            const entrant1_id: string = entrantPlayers.get(player1);
            const entrant2_id: string = entrantPlayers.get(player2);
            let winner_id: string = null;
            switch (winner) {
                case '1':
                case player1:
                    winner_id = entrant1_id;
                    break;
                case '2':
                case player2:
                    winner_id = entrant2_id;
                    break;
                default:
                    logger.info(`No winner found in ${player1} vs ${player2}`);
                    winner_id = null;
                    break;
            }
            const replays: string[] = Object.keys(pairing)
                .filter(
                    (key): key is `replay${number}` => {
                        return /^replay\d+$/.test(key);
                    })
                .map(key => {
                    return pairing[key] as string;
                })
            const pairingData: PairingDto = {
                round_id: round_id,
                entrant1_id: entrant1_id,
                entrant2_id: entrant2_id,
                winner_id: winner_id,
            }
            const pairingResponse: StoredPairing = await PairingRepository.createPairing(pairingData, pairing);
            for (const url of replays) {
                if (!!pairingResponse && !!url) {
                    const replayResponse: StoredReplay = await PairingRepository.createReplay(pairingResponse.id, url, replays.indexOf(url) + 1);
                    replaysData.add(replayResponse);
                }
            }
            pairings.add(pairingResponse);
        }
        return pairings;
    }
}

export default PairingImportService;