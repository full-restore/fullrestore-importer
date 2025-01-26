import axios, {AxiosResponse} from "axios";
import {logger, roundByesUrl} from "../app";
import {RoundBye} from "../interfaces/pairing";
import {EntrantPlayer} from "../interfaces/player";
import {Round} from "../interfaces/tournament";

class RoundByeRepository {

    static async create(round: Round, entrantPlayer: EntrantPlayer): Promise<RoundBye | undefined> {
        try {
            const response: AxiosResponse = await axios.post(roundByesUrl, {
                round_id: round.id,
                entrant_player_id: entrantPlayer.id,
            });
            const { id, round_id, entrant_player_id } = response.data;
            logger.info(`Bye created for entrant ${entrantPlayer.player.spreadsheetAlias.psAlias} with UUID ${id}`);
            return {
                id: id,
                round: round,
                entrantPlayer: entrantPlayer,
            }
        } catch (error) {
            switch (error.status) {
                case 409:
                    logger.warn(`WARNING: Bye already exists for ${entrantPlayer.player.spreadsheetAlias.psAlias} in round ${round.roundNumber}`);
                    return undefined;
                default:
                    logger.error(`FATAL on creating RoundBye: ${error.message}`);
                    throw new Error(error.message);
            }
        }
    }
}

export default RoundByeRepository;