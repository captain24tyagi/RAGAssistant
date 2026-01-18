import axios from 'axios';

const api = axios.create({
    baseURL: 'http://127.0.0.1:8000',
    headers: {
        'Content-Type': 'application/json',
    },
});

export const chatApi = {
    sendMessage: async (question: string) => {
        const response = await api.post('/chat', { question });
        return response.data;
    },
};

export default api;
