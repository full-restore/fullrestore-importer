import axios from "axios";

class ApiResponse {

    private URL: string;
    private responses: Map<string, ApiResponse> = new Map();
    constructor(URL: string) {
        this.URL = URL;
    }

    // private async handleApi

    async transformTournament(tournamentCsv: Buffer) {
        try {
            const response = await axios.post(`${this.URL}/api/tournaments`, )
        } catch (error) {

        }
    }

    async transformPlayer(playerCsv: Buffer) {
        
    }

    async transformBye(byeCsv: Buffer) {
        
    }

    async transformRound(roundCsv: Buffer) {
        
    }

    async transformPairing(pairingCsv: Buffer) {
        
    }
}

export default ApiResponse;