import axios, {AxiosResponse} from "axios";
import * as fs from 'fs';
import csv = require('csv-parser');
import {PathLike} from "node:fs";
import {getLogger, Logger} from "log4js";

const logger: Logger = getLogger("app");

const csvPrefix = "./Fullrestore Import Template - ";
const playerCsv: PathLike = csvPrefix + "player.csv";
const tournamentCsv: PathLike = csvPrefix + "tournament.csv";
const byeCsv: PathLike = csvPrefix + "bye.csv";
const roundCsv: PathLike = csvPrefix + "round.csv";
const pairingCsv: PathLike = csvPrefix + "pairing.csv";

class Transformers {
    private readonly URL: string;
    private readonly playersUrl: string;
    private readonly playerAliasesUrl: string;
    private readonly formatsUrl: string;
    private readonly tournamentsUrl: string;
    private readonly entrantPlayersUrl: string;
    private readonly roundsUrl: string;
    private readonly byesUrl: string;
    private readonly pairingsUrl: string;
    private readonly replaysUrl: string;

    constructor(URL: string) {
        this.URL = URL;
        this.playersUrl = this.URL + "/api/players";
        this.playerAliasesUrl = this.URL + "/api/playerAliases";
        this.entrantPlayersUrl = this.URL + "/api/entrantPlayers";
        this.tournamentsUrl = this.URL + "/api/tournaments";
        this.formatsUrl = this.URL + "/api/formats";
        this.roundsUrl = this.URL + "/api/rounds";
        this.byesUrl = this.URL + "/api/roundByes";
        this.pairingsUrl = this.URL + "/api/pairings";
        this.replaysUrl = this.URL + "/api/replays";
    }

    async transformPlayer() {
        const csvData: any[] = await loadCsv(playerCsv);
        for await (const record of csvData) {

            // sorry man, it had to be this way
            if (record.discord_user.toLowerCase() !== cleanDiscordUsername(record.discord_user).toLowerCase()) {
                logger.error("FATAL: Invalid Discord Username");
                throw new Error(`Invalid Discord Username: '${record.discord_user}'`);
            }
            const cleanPsUser: string = cleanPsUsername(record.ps_user).toLowerCase();
            let existingUser: string = await this.findPlayerIdByAlias(cleanPsUser);
            if (existingUser) continue;

            record.discord_user.toLowerCase();
            makeEmptyStringsNull(record);
            const { ps_user, discord_user } = record;
            let id: string;

            await axios.post(this.playersUrl, record)
                .then((response) => {
                    logger.info(`Player '${ps_user}' added with UUID ${response.data.id}`);
                    id = response.data.id;
                })
                .catch((error) => {
                    switch (error.response.status) {
                        case 409:
                            logger.error(`FATAL: Alias '${cleanPsUser}' already exists on another player`);
                            throw error;
                        case 404:
                            logger.error(`Error 404: Not found on ${this.playersUrl}`);
                            throw error;
                        default:
                            logger.error(`FATAL: ${JSON.stringify(error.response.data)}`);
                            throw error;
                    }
                });
            await axios.post(this.playerAliasesUrl, { player_id: id, ps_alias: cleanPsUser })
                .then(() => {
                    logger.info(`Player Alias '${cleanPsUser}' added for ${ps_user}`);
                })
                .catch((error) => {
                    if (error.response.status === 409) {
                        logger.error(`FATAL: Alias '${cleanPsUser}' already exists on another player.`);
                        logger.error(`(If you arrived here from a previous error on this user and have fixed
                        the issue, run the importer again)`);
                        throw error;
                    } else {
                        logger.error(`FATAL: ${JSON.stringify(error.response.data)}`);
                        throw error;
                    }
                });
        }
    }

    async transformTournament() {
        const csvData: any[] = await loadCsv(tournamentCsv);
        if (csvData.length > 1) {
            logger.error(`No uploading more than 1 tournament at a time. It's rude.`);
            throw new Error("UploadingMoreThanOneTournamentAtATimeError");
        }
        const tournamentData = csvData[0];
        makeEmptyStringsNull(tournamentData);
        const { name, season, format, prize_pool, individual_winner, team_tour, team_winner } = tournamentData
        const individualWinnerUuid = await this.findPlayerIdByAlias(individual_winner);
        logger.info(`Adding ${individual_winner} as tournament winner`)
        try {
            logger.info("Processing format...");
            await this.checkFormat(format);
        } catch (error) {
            logger.error('FATAL: Initialising format failed: \n', error);
            throw error;
        }
        await axios.post(this.tournamentsUrl, {
            name,
            season,
            format,
            current_round: 0,
            prize_pool,
            individual_winner: individualWinnerUuid,
            team_tour: false, // not implemented
            team_winner: null, // not implemented
        })
            .then((response) => {
                logger.info(`Tournament '${tournamentData.name}' added with UUID ${response.data.id}`);
            })
            .catch((error) => {
                switch (error.response.status) {
                    case 409: {
                        logger.warn(`'${tournamentData.name}' already exists. Continuing...`);
                        break;
                    }
                    case 404:
                        logger.error(`Error 404: Not found on ${this.playersUrl}`);
                        throw error;
                    default:
                        logger.error(`FATAL: ${JSON.stringify(error.response.data)}`);
                        throw error;
                }
            });
    }

    async checkFormat(format: string) {
        await axios.post(this.formatsUrl, { format: format })
            .then((response) => {
                logger.info(`Format '${format}' not found; added successfully`);
            })
            .catch((error) => {
                switch (error.response.status) {
                    case 409:
                        logger.info(`'${format}' exists. Continuing...`);
                        break;
                    default:
                        logger.error(`FATAL: ${JSON.stringify(error.response.data)}`);
                        throw error;
                }
            });
    }

    async transformRound() {

    }

    async transformBye() {
        
    }

    async transformPairing() {
        
    }

    findPlayerIdByAlias(psAlias: string): Promise<any> {
        return new Promise((resolve, reject) => {
            axios.get(this.playerAliasesUrl + "/" + psAlias)
                .then((response) => {
                    logger.info(`Player Alias ${psAlias} found!`);
                    resolve(response.data.player_id);
                })
                .catch((error) => {
                    if (error.response.status === 404) {
                        logger.info(`Player Alias ${psAlias} NOT found.`);
                        resolve(null);
                    } else {
                        logger.error(`FATAL: ${JSON.stringify(error.response.data)}`);
                        reject(error);
                    }
                });
        });
    }
}

async function loadCsv(csvFile: PathLike): Promise<any[]> {
    return new Promise((resolve, reject) => {
        const array: any[] = [];
        fs.createReadStream(csvFile)
            .pipe(csv())
            .on("data", (data) => array.push(data))
            .on("end", () => {
                logger.info(`Init successful on ${csvFile.toString()}.`);
                resolve(array);
            })
            .on("error", (error) => {
                logger.error("Error reading " + csvFile.toString(), error);
                reject(error);
            });
    });
}

function cleanDiscordUsername(input: string) {
    return input.replace(/[^a-zA-Z0-9._]/g, '');
}
function cleanPsUsername(input: string) {
    return input.replace(/[^a-zA-Z0-9]/g, '');
}

function makeEmptyStringsNull(object: any) {
    Object.keys(object).forEach(function(key: string) {
        if (object[key] === "") object[key] = null;
    });
}

export default Transformers;