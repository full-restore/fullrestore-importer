import axios, {AxiosError, AxiosResponse} from "axios";
import {logger, roundsUrl} from "../app";
import {RoundDto, StoredRound} from "../states";

class RoundRepository {

    static async create(round: RoundDto): Promise<StoredRound> {
        try {
            const response: AxiosResponse = await axios.post(roundsUrl, round);
            logger.info(`Round ${round.round} created with UUID ${response.data.id}`);
            return response.data;
        } catch (error) {
            if (error instanceof AxiosError) {
                switch (error.status) {
                    case 409:
                        const existingRound: StoredRound = await RoundRepository.get(round.tournament_id, round.round);
                        logger.warn(`WARNING: Round ${round.round} already exists`);
                        return existingRound;
                    default:
                        logger.error(`FATAL on transformRound: ${JSON.stringify(error.response?.data)}`);
                        throw (error);
                }
            }
        }
    }

    static async get(tournament_id: string, round: number): Promise<StoredRound> {
        try {
            const response: AxiosResponse = await axios.get(`${roundsUrl}?tournament_id=${tournament_id}&round=${round}`);
            return response.data[0];
        } catch (error) {
            logger.error(`FATAL on Round get: ${JSON.stringify(error.response?.data)}`);
            throw new Error(error.message);
        }
    }
}

export default RoundRepository;