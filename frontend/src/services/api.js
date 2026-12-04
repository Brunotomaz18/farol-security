import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000",
    timeout: 10000,
    headers: {
        "Content-Type": "application/json"
    }
});

export async function verifyAddress(value) {
    const response = await api.post("/api/verify", { value });
    return response.data;
}

export async function analyzeMessage(message) {
    const response = await api.post("/api/analyze-message", { message });
    return response.data;
}

export async function analyzeTransaction(transaction) {
    const response = await api.post("/api/analyze-transaction", transaction);
    return response.data;
}

export default api;
