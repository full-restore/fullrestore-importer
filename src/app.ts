import axios from "axios";
import { Logger } from "log4js";
import * as dotenv from "dotenv";
import * as log4js from "log4js";
import PlayerImportService from "./services/playerImportService";
import TournamentImportService from "./services/tournamentImportService";
import RoundImportService from "./services/roundImportService";
import RoundByeImportService from "./services/roundByeImportService";
import PairingImportService from "./services/pairingImportService";
import {EntrantPlayer, Player} from "./interfaces/player";
import {Round, Tournament} from "./interfaces/tournament";
import {Pairing, RoundBye} from "./interfaces/pairing";

dotenv.config();
axios.defaults.baseURL = process.env.API_URL || 'http://localhost:3000';
axios.defaults.headers.common['Authorization'] = `Bearer ${process.env.API_TOKEN}`;
export const logger: Logger = log4js.getLogger();

const date = new Date();
const csvPrefix = "./Fullrestore Import Template - ";
log4js.configure({
    appenders: {
        console: { type: 'console' },
        app: { type: 'file', filename: `./logs/importer-${date.getFullYear()}-${date.getMonth()+1}-${date.getDate()} ${date.getHours()}:${date.getMinutes()}:${date.getSeconds()}.log`},
    },
    categories: {
        default: {
            appenders: ['console', 'app'],
            level: process.env.LOG4JS_LEVEL || 'WARN'
        }
    }
});

async function app() {
    let players: Set<Player> = new Set();
    let tournament: Tournament;
    let entrantPlayers: Set<EntrantPlayer> = new Set();
    let rounds: Set<Round> = new Set();
    let roundByes: Set<RoundBye> = new Set();
    let pairings: Set<Pairing> = new Set();

    logger.info("Connecting to " + axios.defaults.baseURL);
    // const parser = new Transformers(axios.defaults.baseURL);
    try {

        logger.info("Processing players...");
        players = await new PlayerImportService().importPlayers(csvPrefix + "player.csv");

        logger.info("Processing tournament...");
        tournament = await new TournamentImportService().importTournament(csvPrefix + "tournament.csv");

        logger.info("Processing rounds...");
        rounds = await new RoundImportService().importRounds(csvPrefix + "round.csv", tournament);

        logger.info("Processing players as entrants...");
        entrantPlayers = await new PlayerImportService().importEntrantPlayers(players, tournament);

        logger.info("Processing byes...");
        roundByes = await new RoundByeImportService().importByes(csvPrefix + "bye.csv", rounds, entrantPlayers);

        logger.info("Processing pairings and replays...");
        pairings = await new PairingImportService().importPairings(csvPrefix + "pairing.csv", rounds, entrantPlayers);

    } catch (error) {
        logger.error('FATAL: import failed:\n', error);
    }
    console.log("Exiting...");
}

app().catch((err) => {
    console.error(err);
});

export const playersUrl = `${axios.defaults.baseURL}/api/players`;
export const playerAliasesUrl = `${axios.defaults.baseURL}/api/playerAliases`;
export const formatsUrl = `${axios.defaults.baseURL}/api/formats`;
export const tournamentsUrl = `${axios.defaults.baseURL}/api/tournaments`;
export const entrantPlayersUrl = `${axios.defaults.baseURL}/api/entrantPlayers`;
export const roundsUrl = `${axios.defaults.baseURL}/api/rounds`;
export const roundByesUrl = `${axios.defaults.baseURL}/api/roundByes`;
export const pairingsUrl = `${axios.defaults.baseURL}/api/pairings`;
export const replaysUrl = `${axios.defaults.baseURL}/api/replays`;
