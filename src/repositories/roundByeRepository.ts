import axios, {AxiosError, AxiosResponse} from "axios";
import {logger, roundByesUrl} from "../app";
import {StoredRoundBye} from "../states";

class RoundByeRepository {

    static async create(round_id: string, entrant_player_id: string): Promise<StoredRoundBye> {
        const roundBye = { round_id, entrant_player_id };
        try {
            const response: AxiosResponse = await axios.post(roundByesUrl, roundBye);
            logger.info(`Bye created for entrant ${entrant_player_id} with UUID ${response.data.id}`);
            return response.data;
        } catch (error) {
            if (error instanceof AxiosError) {
                switch (error.status) {
                    case 409:
                        logger.warn(`WARNING: Bye already exists for ${entrant_player_id} in round ${round_id}`);
                        break;
                    default:
                        logger.error(`FATAL on creating RoundBye: ${JSON.stringify(error.response?.data)}`);
                        throw error;
                }
            } else {
                logger.error(`FATAL on creating RoundBye: ${error.message}`);
                throw new Error(error.message);
            }
        }
    }
}

export default RoundByeRepository;