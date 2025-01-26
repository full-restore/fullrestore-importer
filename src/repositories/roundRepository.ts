import axios, {AxiosError, AxiosResponse} from "axios";
import {logger, roundsUrl} from "../app";
import {Round, RoundDto, Tournament} from "../interfaces/tournament";

class RoundRepository {

    private static fillerTimestamp: string = "1970-01-01T00:00:00.000Z";

    static async create(reqTournament: Tournament, reqRoundNumber: number, reqName?: string, reqDeadline?: string): Promise<Round> {
        try {
            const roundDto: RoundDto = {
                tournament_id: reqTournament.id,
                round: reqRoundNumber,
                name: reqName,
                deadline: this.fillerTimestamp,
            }
            const response: AxiosResponse = await axios.post(roundsUrl, roundDto);
            const { id, tournament_id, round, name, deadline } = response.data;
            logger.info(`Round ${round} created with UUID ${id}`);
            return {
                id: id,
                tournament: round.tournament,
                roundNumber: round,
                name: name,
                deadline: deadline,
            };
        } catch (error) {
            if (error instanceof AxiosError) {
                switch (error.status) {
                    case 409:
                        const existingRound: Round = await RoundRepository.get(reqTournament, reqRoundNumber);
                        logger.warn(`WARNING: Round ${existingRound.roundNumber} already exists`);
                        return existingRound;
                    default:
                        logger.error(`FATAL on RoundRepository.create: ${JSON.stringify(error.response?.data)}`);
                        throw (error);
                }
            } else {
                logger.error(`FATAL: on RoundRepository.create: ${error.message}`);
                throw new Error(error.message);
            }
        }
    }

    static async get(tournament: Tournament, roundNumber: number): Promise<Round> {
        try {
            const response: AxiosResponse = await axios.get(`${roundsUrl}?tournament_id=${tournament.id}&round=${roundNumber}`);
            const { id, tournament_id, round, name, deadline } = response.data[0];
            return {
                id: id,
                tournament: tournament,
                roundNumber: round,
                name: name,
                deadline: deadline,
            };
        } catch (error) {
            logger.error(`FATAL on Round get: ${JSON.stringify(error.response?.data)}`);
            throw new Error(error.message);
        }
    }
}

export default RoundRepository;