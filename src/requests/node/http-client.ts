import axios from "axios";
import http from "http";
import https from "https";

const httpAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 50,
  maxFreeSockets: 10,
  timeout: 60000,
});

const httpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 50,
  maxFreeSockets: 10,
  timeout: 60000,
});

const axiosInstance = axios.create({
  baseURL: "",
  httpAgent,
  httpsAgent,
  maxRedirects: 5,
  timeout: 180000,
});

export { axiosInstance };
