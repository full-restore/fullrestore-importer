import {Format} from "log4js";
import axios, {AxiosError, AxiosResponse} from "axios";
import {formatsUrl, logger} from "../app";

class FormatRepository {

    static async create(format: string): Promise<Format> {
        try {
            const response: AxiosResponse = await axios.post(formatsUrl, {format: format});
            logger.info(`Format '${format}' not found; created successfully`);
            return response.data.format;
        } catch (error) {
            if (error instanceof AxiosError) {
                switch (error.response?.status) {
                    case 409:
                        logger.info(`'${format}' exists. Continuing...`);
                        break;
                    default:
                        logger.error(`FATAL on creating Format: ${JSON.stringify(error.response?.data)}`);
                        throw error;
                }
            } else {
                logger.error(`FATAL on creating Format: ${error.message}`);
                throw new Error(error.message);
            }
        }
    }
}

export default FormatRepository;