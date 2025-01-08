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
    private readonly entrantPlayersUrl: string;
    private readonly tournamentsUrl: string;
    private readonly formatsUrl: string;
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
                throw new Error(`Invalid Discord Username: ${record.discord_user}`);
            }
            const cleanPsUser: string = cleanPsUsername(record.ps_user).toLowerCase();
            let newUser: boolean = true;

            await axios.get(this.playerAliasesUrl + "/" + cleanPsUser)
                .then(() => {
                    newUser = false;
                    logger.info(`Player Alias ${cleanPsUser} found!`);
                })
                .catch((error) => {
                    if (error.response.status === 404) {
                        logger.info(`Player Alias ${cleanPsUser} NOT found.`);
                    } else {
                        logger.error(`FATAL: ${JSON.stringify(error.response.data)}`);
                        throw error;
                    }
                });

            if (!newUser) continue;

            record.discord_user.toLowerCase();
            const { ps_user, discord_user } = record;
            let id: string;

            await axios.post(this.playersUrl, record)
                .then((response) => {
                    logger.info(`Player ${ps_user} added with UUID ${response.data.id}`);
                    id = response.data.id;
                })
                .catch((error) => {
                    switch (error.response.status) {
                        case 409:
                            logger.error(`FATAL: Alias ${cleanPsUser} already exists on another player`);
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
                    logger.info(`Player Alias "${cleanPsUser}" added for ${ps_user}`);
                })
                .catch((error) => {
                    if (error.response.status === 409) {
                        logger.error(`FATAL: Alias ${cleanPsUser} already exists on another player`);
                        throw error;
                    } else {
                        logger.error(`FATAL: ${JSON.stringify(error.response.data)}`);
                        throw error;
                    }
                });
        }
    }

    async transformTournament() {

    }

    async transformRound() {

    }

    async transformBye() {
        
    }

    async transformPairing() {
        
    }
}

async function loadCsv(csvFile: PathLike): Promise<any[]> {
    return new Promise((resolve, reject) => {
        const array: any[] = [];
        fs.createReadStream(csvFile)
            .pipe(csv())
            .on("data", (chunk) => array.push(chunk))
            .on("end", () => {
                logger.info("Init successful on players CSV.");
                resolve(array);
            })
            .on("error", (error) => {
                logger.error("Error reading " + csvFile.toString(), error);
                reject(error);
            });
    });
}

async function retrieveDbEntries(requestUrl: string) {
    try {
        const response: AxiosResponse = await axios.get(requestUrl);
        return response;
    } catch (error) {
        logger.error("Error with GET request at " + requestUrl, error);
    }
}

function cleanDiscordUsername(input: string) {
    return input.replace(/[^a-zA-Z0-9._]/g, '');
}
function cleanPsUsername(input: string) {
    return input.replace(/[^a-zA-Z0-9]/g, '');
}


export default Transformers;