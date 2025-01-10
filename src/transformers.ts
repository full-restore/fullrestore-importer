import axios, {AxiosResponse} from "axios";
import * as fs from 'fs';
import {PathLike} from "node:fs";
import {getLogger, Logger} from "log4js";
const logger: Logger = getLogger("app");
import csv from "csv-parser";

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
    private readonly players: Map<string, string> = new Map();
    private tournament: {
        id: string;
        name: string;
        season: number;
        format: string;
        current_round: number;
        prize_pool?: number;
        individual_winner?: string;
    };
    private readonly roundIds: Map<string, number> = new Map();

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
            const existingUser: string = await this.getExistingAlias(cleanPsUser);
            if (existingUser) {
                this.players.set(existingUser, cleanPsUser);
                continue;
            }

            record.discord_user.toLowerCase();
            makeEmptyStringsNull(record);
            const { ps_user, discord_user } = record;
            let id: string;

            await axios.post(this.playersUrl, record)
                .then((response: { data: { id: string; }; }) => {
                    logger.info(`Player '${ps_user}' added with UUID ${response.data.id}`);
                    id = response.data.id;
                })
                .catch((error: { response: { status: number; data: JSON; }; }) => {
                    switch (error.response.status) {
                        case 409:
                            logger.error(`FATAL: Alias '${cleanPsUser}' already exists on another player`);
                            throw error;
                        case 404:
                            logger.error(`Error 404: Not found on ${this.playersUrl}`);
                            throw error;
                        default:
                            logger.error(`FATAL on transformPlayer: ${JSON.stringify(error.response.data)}`);
                            throw error;
                    }
                });
            await axios.post(this.playerAliasesUrl, { player_id: id, ps_alias: cleanPsUser })
                .then(() => {
                    logger.info(`Player Alias '${cleanPsUser}' added for ${ps_user}`);
                    this.players.set(id, cleanPsUser);
                })
                .catch((error: { response: { status: number; data: JSON; }; }) => {
                    if (error.response.status === 409) {
                        logger.error(`FATAL: Alias '${cleanPsUser}' already exists on another player.`);
                        logger.error(`(If you arrived here from a previous error on this user and have fixed
                        the issue, run the importer again)`);
                        throw error;
                    } else {
                        logger.error(`FATAL on transformPlayer Alias: ${JSON.stringify(error.response.data)}`);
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
        this.tournament = tournamentData;
        const {
            name,
            season,
            format,
            current_round,
            prize_pool,
            individual_winner,
            team_tour,
            team_winner
        } = tournamentData;
        const individualWinnerUuid = await this.getExistingAlias(this.tournament.individual_winner);
        try {
            logger.info("Processing format...");
            await this.checkFormat(this.tournament.format);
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
            .then((response: { data: { id: string; }; }) => {
                logger.info(`Tournament '${tournamentData.name}' added with UUID ${response.data.id}`);
                logger.info(`Setting ${individual_winner} as tournament winner`);
                this.tournament.id = response.data.id;
                logger.info(`Tournament_id is ${response.data.id}`);
            })
            .catch(async(error: { response: { status: number; data: JSON; }; }) => {
                switch (error.response.status) {
                    case 409: {
                        this.tournament.id = await this.getExistingTournament();
                        logger.warn(`'${tournamentData.name}' already exists: tournament_id is ${this.tournament.id}`);
                        break;
                    }
                    case 404:
                        logger.error(`Error 404: Not found on ${this.playersUrl}`);
                        throw error;
                    default:
                        logger.error(`FATAL on transformTournament: ${JSON.stringify(error.response.data)}`);
                        throw error;
                }
            });
    }

    async checkFormat(format: string) {
        await axios.post(this.formatsUrl, { format: format })
            .then(() => {
                logger.info(`Format '${format}' not found; added successfully`);
            })
            .catch((error: { response: { status: number; data: string; }; }) => {
                switch (error.response.status) {
                    case 409:
                        logger.info(`'${format}' exists. Continuing...`);
                        break;
                    default:
                        logger.error(`FATAL on checkFormat: ${JSON.stringify(error.response.data)}`);
                        throw error;
                }
            });
    }

    async setEntrants() {
        for (const [ id, user ] of this.players.entries()) {
            logger.info(`Entrant UUID: ${id} for: ${user}`);
            await axios.post(this.entrantPlayersUrl, { player_id: id, tournament_id: this.tournament.id })
                .then((response) => {
                    logger.info(`'${user}' entered with entrant UUID ${id}`);
                })
                .catch((error: { response: { status: number; data: JSON; }; }) => {
                    switch (error.response.status) {
                        case 409:
                            logger.warn(`WARNING: Entrant '${user}' exists: ${JSON.stringify(error.response.data)}`);
                            this.getExistingEntrant({ player_id: id, tournament_id: this.tournament.id });
                            break;
                        default:
                            logger.error(`FATAL on setEntrants: ${JSON.stringify(error.response.data)}`);
                            throw (error);
                    }
                });
            }
    }

    async transformRound() {
        const csvData: any[] = await loadCsv(roundCsv);
        let i: number = 1;
        while (i <= csvData[0].rounds) {
            await axios.post(this.roundsUrl, {
                tournament_id: this.tournament.id,
                round: i,
                deadline: "1970-01-01T00:00:00.000Z"
                })
                .then((response) => {
                    this.roundIds.set(response.data.id, i);
                    logger.info(`Round ${i} UUID: ${response.data.id}`);
                })
                .catch(async(error: { response: { status: number; data: JSON; }; }) => {
                    switch (error.response.status) {
                        case 409:
                            this.roundIds.set(await this.getExistingRound(i), i);
                            logger.warn(`WARNING: Round ${i} already exists: ${JSON.stringify(error.response.data)}`);
                            break;
                        default:
                            logger.error(`FATAL on transformRound: ${JSON.stringify(error.response.data)}`);
                            throw (error);
                    }
                });
            i++;
        }
    }

    async transformBye() {
        
    }

    async transformPairing() {
        
    }

    private getExistingAlias(psAlias: string): Promise<any> {
        return new Promise((resolve, reject) => {
            axios.get(this.playerAliasesUrl + "/" + psAlias)
                .then((response: { data: { player_id: string; }; }) => {
                    logger.info(`Player Alias ${psAlias} found!`);
                    resolve(response.data.player_id);
                })
                .catch((error: { response: { status: number; data: JSON; }; }) => {
                    if (error.response.status === 404) {
                        logger.info(`Player Alias ${psAlias} NOT found.`);
                        resolve(null);
                    } else {
                        logger.error(`FATAL on getExistingAlias: ${JSON.stringify(error.response.data)}`);
                        reject(error);
                    }
                });
        });
    }

    private getExistingTournament(): Promise<any> {
        return new Promise((resolve, reject) => {
            axios.get(`${this.tournamentsUrl}?name=${this.tournament.name}&season=${this.tournament.season}`)
                .then((response)  => {
                    resolve(response.data[0].id);
                })
                .catch((error: { response: { status: number; data: JSON; }; }) => {
                    logger.error(`FATAL on getExistingTournament: ${JSON.stringify(error.response.data)}`);
                    reject(error);
                });
        });
    }

    private getExistingEntrant(entrant: { player_id: string; tournament_id: string }) {
        return new Promise((resolve, reject) => {
            axios.get(`${this.entrantPlayersUrl}?player_id=${entrant.player_id}&tournament_id=${entrant.tournament_id}`)
                .then((response: { data : { id: string; }; }) => {
                    resolve(response.data.id);
                })
                .catch((error: { response: { status: number; data: JSON; }; }) => {
                    logger.error(`FATAL on getExistingEntrant: ${JSON.stringify(error.response.data)}`);
                    reject(error);
                });
        });
    }

    private getExistingRound(roundNo: number): Promise<any> {
        return new Promise((resolve, reject) => {
            axios.get(`${this.roundsUrl}?tournament_id=${this.tournament.id}&round=${roundNo}`)
                .then((response) => {
                    resolve(response.data[0].id);
                })
                .catch((error: { response: { status: number; data: JSON; }; }) => {
                    logger.error(`FATAL on getExistingRound: ${JSON.stringify(error.response.data)}`);
                    reject(error);
                });
        });
    }
}

async function loadCsv(csvFile: PathLike): Promise<any[]> {
    return new Promise((resolve, reject) => {
        const array: any[] = [];
        fs.createReadStream(csvFile)
            .pipe(csv())
            .on("data", (data: string) => array.push(data))
            .on("end", () => {
                logger.info(`Init successful on ${csvFile.toString()}.`);
                resolve(array);
            })
            .on("error", (error: Error) => {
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