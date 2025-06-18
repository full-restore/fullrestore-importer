import axios from "axios";
import * as dotenv from "dotenv";
import * as log4js from "log4js";
import * as frs from "@fullrestore/service"
dotenv.config();
axios.defaults.baseURL = process.env.API_URL || 'http://localhost:3000';
axios.defaults.headers.common['Authorization'] = `Bearer ${process.env.API_TOKEN}`;
export const logger = log4js.getLogger();

const date = new Date();
const csvPrefix = "./Fullrestore Import Template - ";
log4js.configure({
    appenders: {
        console: { type: 'console' },
        app: { type: 'file', filename: `./logs/importer-${date.getFullYear()}-${date.getMonth()+1}-${date.getDate()} ${date.getHours()}:${date.getMinutes()}:${date.getSeconds()}.log`},
        api: { type: 'file', filename: `./logs/importer-${date.getFullYear()}-${date.getMonth()+1}-${date.getDate()} ${date.getHours()}:${date.getMinutes()}:${date.getSeconds()}.log`},

    },
    categories: {
        default: {
            appenders: ['console', 'app'],
            level: process.env.LOG4JS_LEVEL || 'ERR'
        },
        api: {
            appenders: ['console', 'app'],
            level: process.env.LOG4JS_LEVEL || 'ERR'
        }
    }
});

async function app() {
    const config = frs.createConfig( { baseUrl: axios.defaults.baseURL, apiKey: process.env.API_KEY, logger: logger } );
    let players: Set<frs.PlayerEntity> = new Set();
    let tournament: frs.TournamentEntity;
    let entrantPlayers: Set<frs.EntrantPlayerEntity> = new Set();
    let rounds: Set<frs.RoundEntity> = new Set();
    let roundByes: Set<frs.RoundByeEntity> = new Set();
    let pairings: Set<frs.PairingEntity> = new Set();

    logger.info("Connecting to " + axios.defaults.baseURL);
    try {

        logger.info("Processing players...");
        players = await new frs.PlayerImportService(config, logger).importPlayers(csvPrefix + "player.csv");

        logger.info("Processing tournament...");
        tournament = await new frs.TournamentImportService(config, logger).importTournament(csvPrefix + "tournament.csv");

        logger.info("Processing rounds...");
        rounds = await new frs.RoundImportService(config, logger).importRounds(csvPrefix + "round.csv", tournament);

        logger.info("Processing players as entrants...");
        entrantPlayers = await new frs.PlayerImportService(config, logger).importEntrantPlayers(players, tournament);

        logger.info("Processing byes...");
        roundByes = await new frs.RoundByeImportService(config, logger).importByes(csvPrefix + "bye.csv", rounds, entrantPlayers);

        logger.info("Processing pairings, replays & content...");
        pairings = await new frs.PairingImportService(config, logger).importPairings(csvPrefix + "pairing.csv", rounds, entrantPlayers);

    } catch (error) {
        logger.error('FATAL: import failed:\n', error);
    }
    console.log("Exiting...");
}

app().catch((err) => {
    console.error(err);
});
