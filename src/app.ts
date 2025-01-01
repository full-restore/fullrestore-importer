
import {parse} from 'csv-parse';
import axios from 'axios';
import * as fs from 'fs';
import ApiResponse from "./apiResponse";

const URL = process.env.API_URL || 'http://localhost:3000';
const csvPrefix = "./Full Restore Template - ";

const tournamentCsv: Buffer = fs.readFileSync(
    csvPrefix + "tournament.csv"
);
const playerCsv: Buffer = fs.readFileSync(
    csvPrefix + "player.csv"
);
const byeCsv: Buffer = fs.readFileSync(
    csvPrefix + "bye.csv"
);
const roundCsv: Buffer = fs.readFileSync(
    csvPrefix + "round.csv"
);
const pairingCsv: Buffer = fs.readFileSync(
    csvPrefix + "pairing.csv"
);



async function app() {
    const process = new ApiResponse(URL);
    try {
        await process.transformTournament(tournamentCsv);
    } catch (error) {
        console.error('FATAL: Tournament CSV Failed:\n', error);
    }
    try {
        await process.transformPlayer(playerCsv);
    } catch (error) {
        console.error('FATAL: Player CSV Failed:\n', error);
    }
    try {
        await process.transformBye(byeCsv);
    } catch (error) {
        console.error('FATAL: Bye CSV Failed:\n', error);
    }
    try {
        await process.transformRound(roundCsv);
    } catch (error) {
        console.error('FATAL: RoundCsv Failed:\n', error);
    }
    try {
        await process.transformPairing(pairingCsv);
    } catch (error) {
        console.error('FATAL: Pairing CSV Failed:\n', error);
    }
}

app().catch((err) => {
    console.error(err);
});