import { playersUrl, playerAliasesUrl, entrantPlayersUrl, logger } from "../app";
import axios, { AxiosError, AxiosResponse } from "axios";
import {PlayerDto, StoredEntrantPlayer, StoredPlayer, StoredPlayerAlias} from "../states";

class PlayerRepository {

    static async createPlayer(player: PlayerDto): Promise<StoredPlayer> {
        try {
            const response: AxiosResponse = await axios.post(playersUrl, player);
            logger.info(`Player '${player.ps_user}' created with UUID ${response.data.id}`);
            return response.data;
        } catch (error) {
            if (error instanceof AxiosError) {
                switch (error.status) {
                    case 409:
                        logger.error(`FATAL: Alias ${player.ps_user} already exists on another player`);
                        throw new AxiosError(error.message);
                    case 404:
                        const msg404: string = `Error 404: Not found on ${playersUrl}`;
                        logger.error(msg404);
                        throw new AxiosError(msg404);
                    default:
                        logger.error(`FATAL on creating Player: ${error.message}`);
                        throw new AxiosError(error.message);
                }
            } else {
                logger.error(`FATAL on creating Player: ${error.message}`);
                throw new Error(error.message);
            }
        }
    }

    static async createEntrantPlayer(player_id: string, tournament_id: string): Promise<StoredEntrantPlayer> {
        try {
            const response: AxiosResponse = await axios.post(entrantPlayersUrl, {
                player_id: player_id,
                tournament_id: tournament_id
            });
            return response.data;
        } catch (error) {
            switch (error.status) {
                case 409:
                    logger.warn(`WARNING: player UUID ${player_id} already has entrant record`);
                    throw (error);
                default:
                    logger.error(`FATAL on creating entrant player: ${error.message}`);
                    throw new Error(error.message);
            }
        }
    }

    static async getAlias(alias: string): Promise<StoredPlayerAlias | null> {
        try {
            const response: AxiosResponse = await axios.get(`${playerAliasesUrl}/${alias}`);
            return response.data;
        } catch (error) {
            switch (error.status) {
                case 404:
                    return null;
                default:
                    logger.error(`FATAL: Error ${error.status} on playerAliasesUrl`);
                    throw new Error(error.message);
            }
        }
    }

    static async getEntrantPlayer(player_id: string, tournament_id: string): Promise<StoredEntrantPlayer | null> {
        try {
            const response: AxiosResponse = await axios.get(`${entrantPlayersUrl}?player_id=${player_id}&tournament_id=${tournament_id}`);
            return response.data[0];
        } catch (error) {
            logger.error(`FATAL on getEntrantPlayer: ${JSON.stringify(error.response?.data)}`);
            throw new Error(error.message);
        }
    }
}

export default PlayerRepository;