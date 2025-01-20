import axios, {AxiosError, AxiosResponse} from "axios";
import {logger, playersUrl, tournamentsUrl} from "../app";
import {StoredTournament, TournamentDto} from "../states";

class TournamentRepository {

    static async create(tournament: TournamentDto): Promise<StoredTournament> {
        try {
            const response: AxiosResponse = await axios.post(tournamentsUrl, tournament);
            logger.info(`Tournament created with UUID ${response.data.id}`);
            return response.data;
        } catch (error) {
            if (error instanceof AxiosError) {
                switch (error.status) {
                    case 409: {
                        const existingTournament: StoredTournament = await TournamentRepository.getExistingTournament(tournament.name, tournament.season);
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
            }
        }
    }
    static async getExistingTournament(name: string, season: number): Promise<StoredTournament> {
        try {
            const response: AxiosResponse = await axios.get(`${tournamentsUrl}?name=${name}&season=${season}`);
            logger.info(`Tournament found with UUID ${response.data[0].id}`);
            return response.data[0];
        } catch (error) {
            logger.error(`FATAL on getExistingTournament: ${JSON.stringify(error.response?.data)}`);
            throw new Error(`FATAL on getExistingTournament: ${JSON.stringify(error.response?.data)}`);
        }
    }
}

export default TournamentRepository;