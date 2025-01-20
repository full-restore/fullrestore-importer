import { PathLike } from "node:fs";
import fs from "node:fs";
import csv from "csv-parser";
import {logger} from "./app";

class csvParser {
    async load(csvFile: PathLike): Promise<any[]> {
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
}

export default csvParser;