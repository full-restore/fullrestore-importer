import Transformers from "./transformers";
import axios from "axios";
import { Logger } from "log4js";
import * as dotenv from "dotenv";
import * as log4js from "log4js";

dotenv.config();

const date = new Date();
log4js.configure({
    appenders: {
        console: { type: 'console' },
        app: { type: 'file', filename: `./logs/importer-${date.getFullYear()}-${date.getMonth()+1}-${date.getDate()} ${date.getHours()}:${date.getMinutes()}:${date.getSeconds()}.log`},
    },
    categories: {
        default: {
            appenders: ['console', 'app'],
            level: process.env.LOG4JS_LEVEL || 'warning'
        }
    }
});

const logger: Logger = log4js.getLogger();

axios.defaults.baseURL = process.env.API_URL || 'http://localhost:3000';
axios.defaults.headers.common['Authorization'] = `Bearer ${process.env.API_TOKEN}`;


async function app() {
    logger.info("Connecting to " + axios.defaults.baseURL);
    const parser = new Transformers(axios.defaults.baseURL);
    try {
        logger.info("Processing players...");
        await parser.transformPlayer();
    } catch (error) {
        logger.error('FATAL: Initialising players failed:\n', error);
    }
    try {
        logger.info("Processing tournament...");

        await parser.transformTournament();
    } catch (error) {
        console.error('FATAL: Initialising tournament failed:\n', error);
    }
    try {
        await parser.setEntrants();
    } catch (error) {
        logger.error('FATAL: Initialising entrants failed: \n', error);
        throw error;
    }
    try {
        await parser.transformRound();
    } catch (error) {
        console.error('FATAL: Initialising rounds failed:\n', error);
    }
    try {
        await parser.transformBye();
    } catch (error) {
        console.error('FATAL: Initialising byes failed:\n', error);
    }
    try {
        await parser.transformPairing();
    } catch (error) {
        console.error('FATAL: Initialising pairings & replays failed:\n', error);
    } finally {
        console.log("Exiting...");
    }
}

app().catch((err) => {
    console.error(err);
});
