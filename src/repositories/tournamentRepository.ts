import axios, {AxiosError, AxiosResponse} from "axios";
import {logger, playersUrl, tournamentsUrl} from "../app";
import {Tournament, TournamentDto} from "../interfaces/tournament";

class TournamentRepository {

    static async create(tournament: TournamentDto): Promise<Tournament> {
        try {
            const response: AxiosResponse = await axios.post(tournamentsUrl, tournament);
            const { id, name, season, format, current_round, prize_pool, individual_winner } = response.data;
            logger.info(`Tournament created with UUID ${id}`);
            return {
                id: id,
                name: name,
                season: season,
                format: format,
                currentRound: current_round,
                prizePool: prize_pool,
                individualWinner: individual_winner,
            };
        } catch (error) {
            if (error instanceof AxiosError) {
                switch (error.status) {
                    case 409: {
                        const existingTournament: Tournament = await TournamentRepository.getExistingTournament(tournament.name, tournament.season);
                        logger.warn(`'${tournament.name}' already exists: tournament_id is ${existingTournament.id}`);
                        return existingTournament;
                    }
                    case 404:
                        logger.error(`Error 404: Not found on ${playersUrl}`);
                        throw error;
                    default:
                        logger.error(`FATAL on tournamentRepository: ${JSON.stringify(error.response?.data)}`);
                        throw error;
                }
            } else {
                throw new Error(`FATAL on tournamentRepository.create: ${error.message}`);
            }
        }
    }
    static async getExistingTournament(existingName: string, existingSeason: number): Promise<Tournament> {
        try {
            const response: AxiosResponse = await axios.get(`${tournamentsUrl}?name=${existingName}&season=${existingSeason}`);
            const { id, name, season, format, current_round, prize_pool, individual_winner } = response.data[0];
            logger.info(`Tournament found with UUID ${id}`);
            return {
                id: id,
                name: name,
                season: season,
                format: format,
                currentRound: current_round,
                prizePool: prize_pool,
                individualWinner: individual_winner,
            };
        } catch (error) {
            logger.error(`FATAL on getExistingTournament: ${JSON.stringify(error.response?.data)}`);
            throw new Error(`FATAL on getExistingTournament: ${JSON.stringify(error.response?.data)}`);
        }
    }
}

export default TournamentRepository;