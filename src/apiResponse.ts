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
const apiData: Map<string, ApiResponse> = new Map();

class ApiResponse {
    private readonly URL: string;
    private readonly playersUrl: string;
    private readonly playerAliasUrl: string;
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
        this.playerAliasUrl = this.URL + "/api/playerAliases";
        this.entrantPlayersUrl = this.URL + "/api/entrantPlayers";
        this.tournamentsUrl = this.URL + "/api/tournaments";
        this.formatsUrl = this.URL + "/api/formats";
        this.roundsUrl = this.URL + "/api/rounds";
        this.byesUrl = this.URL + "/api/roundByes";
        this.pairingsUrl = this.URL + "/api/pairings";
        this.replaysUrl = this.URL + "/api/replays";
    }

    async transformPlayer() {
        try {
            const records = [];
            logger.info("test");
            setTimeout(function() {
                fs.createReadStream(playerCsv)
                    .pipe(csv())
                    .on("data", chunk => records.push(chunk))
                    .on("end", () => {
                    });
            }, 1000);

            const playersResponse: AxiosResponse = await axios.get(this.playersUrl)
            apiData.set(this.playersUrl, playersResponse.data);
            records.forEach((() => playersResponse.data));
        } catch (error) {
            console.error(error);
        }
    }

    async transformTournament() {
        try {
            // const response: AxiosResponse<string, ApiResponse> =
            //     await axios.get(this.tournamentsUrl, );
        } catch (error) {
            console.error(error);
        }
    }

    async transformRound() {

    }

    async transformBye() {
        
    }

    async transformPairing() {
        
    }
}

export default ApiResponse;