import {logger, pairingsUrl, replaysUrl} from "../app";
import axios, {AxiosError, AxiosResponse} from "axios";
import {Pairing, PairingDto, Replay, ReplayDto} from "../interfaces/pairing";
import {EntrantPlayer} from "../interfaces/player";
import {Round} from "../interfaces/tournament";

class PairingRepository {

    private static fillerTimestamp: string = "1970-01-01T00:00:00.000Z";

    static async createPairing(
        round: Round,
        entrantPlayer1: EntrantPlayer,
        entrantPlayer2: EntrantPlayer,
        winner?: EntrantPlayer
    ): Promise<Pairing> {
        logger.info(`INFO: attempting to send Pairing DTO`);
        const playerAlias1: string = entrantPlayer1.player.spreadsheetAlias.psAlias;
        const playerAlias2: string = entrantPlayer2.player.spreadsheetAlias.psAlias;
        const winnerAlias: string | undefined = winner?.player.spreadsheetAlias.psAlias;
        const pairingDto: PairingDto = {
            round_id: round.id,
            entrant1_id: entrantPlayer1.id,
            entrant2_id: entrantPlayer2.id,
            time_scheduled: this.fillerTimestamp,
            time_completed: this.fillerTimestamp,
            winner_id: winner?.id,
        }
        try {
            const response: AxiosResponse = await axios.post(pairingsUrl, pairingDto);
            const { id, round_id, entrant1_id, entrant2_id, time_scheduled, time_completed, winner_id } = response.data;
            logger.info(`Pairing ${playerAlias1} vs ${playerAlias2} created with UUID ${response.data.id}`);
            return {
                id: id,
                round: round,
                entrant1: entrantPlayer1,
                entrant2: entrantPlayer2,
                winner: winner,
                scheduledAt: time_scheduled,
                completedAt: time_completed,
            };
        } catch (error) {
            if (error instanceof AxiosError) {
                switch (error.response?.status) {
                    case 409:
                        const existingPairing: Pairing | null = await this.getPairing(
                            round,
                            entrantPlayer1,
                            entrantPlayer2,
                        );
                        if (!!existingPairing
                            && (existingPairing.round.id === round.id)
                            && (existingPairing.entrant1.id === entrantPlayer1.id)
                            && (existingPairing.entrant2.id === entrantPlayer2.id)
                            && (existingPairing.winner?.id === winner?.id)
                        ) {
                            logger.warn(`Pairing ${playerAlias1} vs ${playerAlias2} exists on round ${round.roundNumber}`);
                            logger.info(`Pairing UUID is ${JSON.stringify(existingPairing.id)}`);
                            return existingPairing;
                        } else if (existingPairing) {
                            await this.deletePairing(existingPairing.id);
                            logger.error(`FATAL: ${playerAlias1} vs ${playerAlias2} conflicts with another pairing in round ${round.roundNumber}`);
                            logger.error(`The conflict pairing and its associated replays have been removed from the server`);
                            throw (error);
                        } else {
                            logger.error(`FATAL: unrecoverable conflict on createPairing '${playerAlias1}' vs '${playerAlias2}': ${JSON.stringify(error)}`);
                            throw (error);
                        }
                    default:
                        logger.error(`FATAL on creating pairing '${playerAlias1}' vs '${playerAlias2}': ${error.message}`);
                        throw (error);
                }
            } else {
                logger.error(`FATAL on creating pairing '${playerAlias1}' vs '${playerAlias2}': ${error.message}`);
                throw new Error(error.message);
            }
        }
    }

    static async getPairing(round: Round, player1: EntrantPlayer, player2: EntrantPlayer): Promise<Pairing | null> {
        try {
            const response: AxiosResponse = await axios.get(`${pairingsUrl}?round_id=${round.id}&player=${player1.player.spreadsheetAlias.psAlias}`);
            const { id, round_id, entrant1_id, entrant2_id, time_scheduled, time_completed, winner_id } = response.data[0];
            const winner = player1.id === winner_id ? player1 : player2;
            return {
                id: id,
                round: round,
                entrant1: player1,
                entrant2: player2,
                winner: winner,
                scheduledAt: time_scheduled,
                completedAt: time_completed,
            };
        } catch (error) {
            logger.error(`FATAL on getPairing: ${JSON.stringify(error.response?.data)}`);
            throw new Error(error.message);
        }
    }

    static async deletePairing(pairing_id: string): Promise<void> {
        try {
            const response: AxiosResponse = await axios.delete(`${pairingsUrl}/${pairing_id}`);
            return response.data;
        } catch (error) {
            logger.error(`FATAL on deletePairing: ${JSON.stringify(error.response?.data)}`);
            throw new Error(error.message);
        }
    }

    static async createReplay(pairing: Pairing, sheetUrl: string, sheetMatchNumber: number): Promise<Replay | undefined> {
        const replayDto: ReplayDto = {
            pairing_id: pairing.id,
            url: sheetUrl,
            match_number: sheetMatchNumber,
        }
        try {
            const response: AxiosResponse = await axios.post(replaysUrl, replayDto);
            const { url, pairing_id, match_number } = response.data;
            logger.info(`Replay created, URL is ${url}`);
            return {
              pairing: pairing,
              url: url,
              matchNumber: match_number,
            };
        } catch (error) {
            switch (error.status) {
                case 409:
                    const existingReplay: Replay = await PairingRepository.getReplay(pairing, sheetUrl, sheetMatchNumber);
                    logger.info(`Existing UUID: ${existingReplay.pairing.id},
                        request UUID: ${pairing.id},
                        existing match number: ${existingReplay.matchNumber},
                        request match number: ${sheetMatchNumber}
                    `);
                    if (existingReplay.pairing.id === pairing.id && existingReplay.matchNumber === sheetMatchNumber) {
                        logger.info(`Replay already found, URL is ${sheetUrl}`);
                        break;
                    } else {
                        logger.error(`FATAL: replay ${sheetUrl} already exists with different parameters: ${JSON.stringify(error.response.data)}`);
                        throw (error);
                    }
                default:
                    logger.error(`FATAL on createReplay:\n${JSON.stringify(error.response?.data)}`);
                    throw new Error(error.message);
            }
        }
    }

    static async getReplay(pairing: Pairing, sheetUrl: string, sheetMatchNumber?: number): Promise<Replay> {
        try {
            const response: AxiosResponse = await axios.get(`${replaysUrl}?url=${sheetUrl}`);
            const { url, pairing_id, match_number } = response.data[0];
            return {
                pairing: pairing,
                url: url,
                matchNumber: match_number,
            };
        } catch (error) {
            logger.error(`FATAL on getReplay: ${JSON.stringify(error.response?.data)}`);
            throw new Error(error.message);
        }
    }
}

export default PairingRepository;