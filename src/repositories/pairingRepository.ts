import {logger, pairingsUrl, replaysUrl} from "../app";
import axios, {AxiosError, AxiosResponse} from "axios";
import {cleanPsUsername} from "../helpers";
import {PairingDto, PairingImport, ReplayDto, StoredPairing, StoredReplay} from "../states";

class PairingRepository {

    static async createPairing(pairing: PairingDto, pairingImport: PairingImport): Promise<StoredPairing> {
        logger.info(`INFO: attempting to send Pairing DTO`);
        try {
            const response: AxiosResponse = await axios.post(pairingsUrl, pairing);
            logger.info(`Pairing ${response.data.Entrant1.Player.ps_user} vs ${response.data.Entrant2.Player.ps_user} created with UUID ${response.data.id}`);
            return response.data;
        } catch (error) {
            if (error instanceof AxiosError) {
                switch (error.response.status) {
                    case 409:
                        const existingPairing: StoredPairing = await this.getPairing(
                            pairing.round_id,
                            cleanPsUsername(pairingImport.player1.toLowerCase())
                        );
                        if ((existingPairing.round_id === pairing.round_id)
                            && (existingPairing.entrant1_id === pairing.entrant1_id)
                            && (existingPairing.entrant2_id === pairing.entrant2_id)
                            && (existingPairing.winner_id === pairing.winner_id)
                        ) {
                            logger.warn(`Pairing ${pairing.entrant1_id} vs ${pairing.entrant2_id} exists on round ${pairingImport.round}`);
                            logger.info(`Pairing UUID is ${JSON.stringify(existingPairing.id)}`);
                            return existingPairing;
                        } else if (existingPairing) {
                            await this.deletePairing(existingPairing.id);
                            logger.error(`FATAL: ${pairingImport.player1} vs ${pairingImport.player2} conflicts with another pairing in round ${pairingImport.round}`);
                            logger.error(`The conflict pairing and its associated replays have been removed from the server`);
                            throw (error);
                        } else {
                            logger.error(`FATAL: unrecoverable conflict on createPairing '${pairingImport.player1}' vs '${pairingImport.player2}': ${JSON.stringify(error)}`);
                            throw (error);
                        }
                    default:
                        logger.error(`FATAL on creating pairing '${pairingImport.player1}' vs '${pairingImport.player2}': ${error.message}`);
                        throw (error);
                }
            } else {
                logger.error(`FATAL on creating pairing '${pairingImport.player1}' vs '${pairingImport.player2}': ${error.message}`);
                throw new Error(error.message);
            }
        }
    }

    static async getPairing(round_id: string, player: string): Promise<StoredPairing | null> {
        try {
            const response: AxiosResponse = await axios.get(`${pairingsUrl}?round_id=${round_id}&player=${player}`);
            return response.data[0];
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

    static async createReplay(pairing_id: string, url: string, match_number: number): Promise<StoredReplay> {
        const replayDto: ReplayDto = {
            pairing_id: pairing_id,
            url: url,
            match_number: match_number,
        }
        try {
            const response: AxiosResponse = await axios.post(replaysUrl, replayDto);
            logger.info(`Replay created, URL is ${response.data.url}`);
            return response.data;
        } catch (error) {
            switch (error.status) {
                case 409:
                    const existingReplay: StoredReplay = await PairingRepository.getReplay(url);
                    logger.debug(`Existing UUID: ${existingReplay.pairing_id},
                        request UUID: ${pairing_id},
                        existing match number: ${existingReplay.match_number},
                        request match number: ${match_number}
                    `);
                    if (existingReplay.pairing_id === pairing_id && existingReplay.match_number === match_number) {
                        logger.info(`Replay already found, URL is ${url}`);
                        break;
                    } else {
                        logger.error(`FATAL: replay ${url} already exists with different parameters: ${JSON.stringify(error.response.data)}`);
                        throw (error);
                    }
                default:
                    logger.error(`FATAL on createReplay:\n${JSON.stringify(error.response?.data)}`);
                    throw new Error(error.message);
            }
        }
    }

    static async getReplay(url: string): Promise<StoredReplay | null> {
        try {
            const response: AxiosResponse = await axios.get(`${replaysUrl}?url=${url}`);
            return response.data[0];
        } catch (error) {
            logger.error(`FATAL on getReplay: ${JSON.stringify(error.response?.data)}`);
            throw new Error(error.message);
        }
    }
}

const exportedClass = PairingRepository;
export default exportedClass;