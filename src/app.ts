import axios from "axios";
import * as dotenv from "dotenv";
import * as log4js from "log4js";
import * as frs from "@fullrestore/service"
import * as fs from "node:fs";
import path from "node:path";
dotenv.config();
axios.defaults.baseURL = process.env.API_URL || 'http://localhost:3000';
axios.defaults.headers.common['Authorization'] = `Bearer ${process.env.API_TOKEN}`;
axios.defaults.headers.common['x-api-key'] = process.env.API_KEY;

export const logger = log4js.getLogger();

const date = new Date();
const importsBaseDir = "./imports";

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

async function checkIfTournamentExists(slug: string): Promise<boolean> {
    try {
        const response = await axios.get(`${process.env.API_URL}/api/tournaments?slug=${slug}`);
        return response.data[0].slug === slug;
    } catch (error) {
        logger.warn(`Error checking if import exists for ${slug}:`, error);
        return false;
    }
}

async function importFromDirectory(slug: string): Promise<void> {

    logger.info(`Starting import for directory: ${slug}`);
    const csvs = fs.readdirSync(importsBaseDir + "/" + slug);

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
        players = await new frs.PlayerImportService(config, logger).importPlayers(`${importsBaseDir}/${slug}/${<string>csvs.find(csv => csv.endsWith("player.csv"))}`);

        logger.info("Processing tournament...");
        tournament = await new frs.TournamentImportService(config, logger).importTournament(`${importsBaseDir}/${slug}/${<string>csvs.find(csv => csv.endsWith("tournament.csv"))}`);

        logger.info("Processing rounds...");
        rounds = await new frs.RoundImportService(config, logger).importRounds(`${importsBaseDir}/${slug}/${<string>csvs.find(csv => csv.endsWith("round.csv"))}`, tournament);

        logger.info("Processing players as entrants...");
        entrantPlayers = await new frs.PlayerImportService(config, logger).importEntrantPlayers(players, tournament);

        logger.info("Processing byes...");
        roundByes = await new frs.RoundByeImportService(config, logger).importByes(`${importsBaseDir}/${slug}/${<string>csvs.find(csv => csv.endsWith("bye.csv"))}`, rounds, entrantPlayers);

        logger.info("Processing pairings, replays & content...");
        pairings = await new frs.PairingImportService(config, logger).importPairings(`${importsBaseDir}/${slug}/${<string>csvs.find(csv => csv.endsWith("pairing.csv"))}`, rounds, entrantPlayers);

        logger.info("Pre-caching pairings...");
        try {
            for (const round of rounds) {
                await axios.post(`${process.env.CLIENT_URL}/api/rounds`, {
                    tournamentSlug: tournament.slug,
                    roundNumber: round.roundNumber,
                    action: 'warm'
                });
                logger.info(`Successfully pre-cached round ${round.roundNumber}.`);
            }
        } catch (error) {
            logger.warn(`[${slug}] Error while caching:\n`, error);
        }

    } catch (error) {
        logger.error(`[${slug}] FATAL: import failed:`, error);
    }

    console.log("Done! Exiting...");
}

function getImportDirectories(): string[] {
    try {
        if (!fs.existsSync(importsBaseDir)) {
            logger.warn(`Imports directory ${importsBaseDir} does not exist`);
            return [];
        }

        return fs.readdirSync(importsBaseDir, { withFileTypes: true })
            .filter(dirent => dirent.isDirectory())
            .map(dirent => dirent.name);
    } catch (error) {
        logger.error('Error reading imports directory:', error);
        return [];
    }
}

function validateRequiredFiles(dirPath: string): boolean {
    const requiredFiles = ['player.csv', 'tournament.csv', 'round.csv', 'bye.csv', 'pairing.csv'];
    const csvs = fs.readdirSync(dirPath);

    for (const file of requiredFiles) {
        if (!csvs.find(csv => csv.endsWith(file))) {
            logger.warn(`Required file missing: ${file}`);
            return false;
        }
    }
    return true;
}

async function processAllImports(): Promise<void> {
    const directories = getImportDirectories();
    logger.info(`Found ${directories.length} import directories`);

    if (directories.length === 0) {
        logger.info("No import directories found. Exiting...");
        return;
    }

    let processedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const dirName of directories) {
        const dirPath = path.join(importsBaseDir, dirName);

        logger.info(`\n--- Processing directory: ${dirName} ---`);

        if (!validateRequiredFiles(dirPath)) {
            logger.warn(`[${dirName}] Skipping due to missing required files`);
            skippedCount++;
            continue;
        }

        try {
            const exists: boolean = await checkIfTournamentExists(dirName);
            if (exists) {
                logger.info(`Tournament '${dirName}' already exists, skipping...`);
                skippedCount++;
                continue;
            }
        } catch (error) {
            logger.warn(`[${dirName}] Could not check if import exists, proceeding anyway...`);
        }

        // Process the import
        try {
            await importFromDirectory(dirName);
            processedCount++;
        } catch (error) {
            logger.error(`[${dirName}] Import failed:`, error);
            failedCount++;
            logger.info(`[${dirName}] Attempting to rollback tournament`);
            try {
                await axios.delete(`${process.env.CLIENT_URL}/api/tournaments/${dirName}`);
            } catch (error) {
                logger.error(`[${dirName}] Could not rollback tournament: ${error}`);
            }
            logger.info(`[${dirName}] Rollback successful`);
        }
    }

    logger.info(`\n=== Import Summary ===`);
    logger.info(`Processed: ${processedCount}`);
    logger.info(`Skipped: ${skippedCount}`);
    logger.info(`Failed: ${failedCount}`);
    logger.info(`Total directories: ${directories.length}`);
}

async function app() {
    try {
        await processAllImports();
    } catch (error) {
        logger.error('FATAL: Application failed:', error);
    }
    console.log("Done! Exiting...");
}

app().catch((err) => {
    console.error(err);
});
